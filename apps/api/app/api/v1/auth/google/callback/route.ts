import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { exchangeCode, fetchProfile, isGoogleConfigured, verifyOAuthState } from '@/lib/auth/google';
import { encryptSecret } from '@/lib/auth/crypto';
import { findOrCreateGoogleUser, issueSession } from '@/lib/domain/auth';
import { seedDefaultCategories } from '@/lib/domain/category';
import { seedDefaultExperts } from '@/lib/domain/expert';
import { seedDefaultSkills } from '@/lib/domain/skill';
import { db } from '@/lib/db';
import { Errors } from '@/lib/http/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATE_COOKIE = 'gauth_state';

/**
 * GET /api/v1/auth/google/callback?code=...&state=...
 *
 * Verifies state (either cookie-based for login or JWT-signed for connecting Gmail),
 * exchanges authorization code for tokens, and performs either connection upsert or
 * Javits session creation redirect.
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

    // 1. Try to verify state as a signed connect_gmail payload
    let isConnectGmail = false;
    let gmailUserId: string | undefined;

    try {
      const decodedState = await verifyOAuthState(state);
      if (decodedState.action === 'connect_gmail' && decodedState.userId) {
        isConnectGmail = true;
        gmailUserId = decodedState.userId;
      }
    } catch {
      // Not a connect_gmail signed state, proceed with login state check
    }

    if (isConnectGmail && gmailUserId) {
      // --- Handle Connect Gmail Flow ---
      const tokens = await exchangeCode(code);
      if (!tokens.access_token) return redirectWebError('no_access_token');

      const profile = await fetchProfile(tokens.access_token);
      if (!profile.email) return redirectWebError('no_email');

      const accessTokenEnc = encryptSecret(tokens.access_token);
      const refreshTokenEnc = tokens.refresh_token ? encryptSecret(tokens.refresh_token) : undefined;
      const expiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000);

      await db.googleConnection.upsert({
        where: { userId: gmailUserId },
        create: {
          userId: gmailUserId,
          email: profile.email,
          accessTokenEnc,
          refreshTokenEnc,
          expiresAt,
        },
        update: {
          email: profile.email,
          accessTokenEnc,
          refreshTokenEnc: refreshTokenEnc ?? undefined, // Keep existing refresh token if not returned
          expiresAt,
        },
      });

      const target = new URL('/settings', env.WEB_BASE_URL);
      target.hash = 'google=connected';
      return NextResponse.redirect(target);
    }

    // --- Handle Standard Google Login/Signup Flow ---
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
      await seedDefaultSkills(resolved.id);
    }
    const session = await issueSession({
      id: resolved.id,
      email: resolved.email,
      name: resolved.name,
    });

    // Build fragment payload — base64-url JSON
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
