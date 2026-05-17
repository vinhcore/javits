import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { exchangeCode, fetchProfile, isGoogleConfigured } from '@/lib/auth/google';
import { findOrCreateGoogleUser, issueSession } from '@/lib/domain/auth';
import { seedDefaultCategories } from '@/lib/domain/category';
import { seedDefaultExperts } from '@/lib/domain/expert';
import { Errors } from '@/lib/http/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATE_COOKIE = 'gauth_state';

/**
 * GET /api/v1/auth/google/callback?code=...&state=...
 *
 * Verifies state nonce, exchanges code for Google tokens, fetches profile,
 * resolves to a Javits user (find by googleId → email link → create new),
 * issues our session, then redirects back to web with tokens in URL fragment.
 *
 * Fragment (not query) keeps tokens out of access logs; web /auth/callback
 * page reads window.location.hash, sets the session, and replaces the URL.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  function redirectWebError(reason: string): NextResponse {
    const target = new URL('/auth/callback', env.WEB_BASE_URL);
    target.hash = `error=${encodeURIComponent(reason)}`;
    return NextResponse.redirect(target);
  }

  try {
    if (!isGoogleConfigured()) {
      throw Errors.serviceUnavailable('Google OAuth not configured');
    }
    if (error) return redirectWebError(error);
    if (!code || !state) return redirectWebError('missing_params');

    const cookieState = req.cookies.get(STATE_COOKIE)?.value;
    if (!cookieState || cookieState !== state) {
      return redirectWebError('invalid_state');
    }

    const tokens = await exchangeCode(code);
    if (!tokens.access_token) return redirectWebError('no_access_token');

    const profile = await fetchProfile(tokens.access_token);
    if (!profile.email) return redirectWebError('no_email');
    if (profile.email_verified === false) return redirectWebError('email_not_verified');

    const resolved = await findOrCreateGoogleUser(profile);
    if (resolved.isNew) {
      await seedDefaultCategories(resolved.id);
      await seedDefaultExperts(resolved.id);
    }
    const session = await issueSession({
      id: resolved.id,
      email: resolved.email,
      name: resolved.name,
    });

    // Build fragment payload — base64-url JSON (tokens kept off the network log)
    const payload = Buffer.from(
      JSON.stringify({
        access: session.access,
        refresh: session.refresh,
        user: session.user,
      }),
      'utf-8',
    ).toString('base64url');

    const target = new URL('/auth/callback', env.WEB_BASE_URL);
    target.hash = `s=${payload}`;

    const res = NextResponse.redirect(target);
    // Clear state cookie (one-shot)
    res.cookies.set(STATE_COOKIE, '', { path: '/', maxAge: 0 });
    return res;
  } catch (e) {
    const reason = e instanceof Error ? e.message : 'unknown';
    return redirectWebError(reason.slice(0, 80));
  }
}
