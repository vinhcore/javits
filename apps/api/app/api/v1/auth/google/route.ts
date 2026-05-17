import { randomBytes } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { buildAuthUrl, isGoogleConfigured } from '@/lib/auth/google';
import { env } from '@/lib/env';
import { Errors } from '@/lib/http/error';
import { fail } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATE_COOKIE = 'gauth_state';
const STATE_TTL_S = 600;

/**
 * GET /api/v1/auth/google
 * Initiates the OAuth dance: generates a state nonce (cookie), redirects
 * user to Google's consent screen.
 */
export async function GET(_req: NextRequest) {
  try {
    if (!isGoogleConfigured()) {
      throw Errors.serviceUnavailable(
        'Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.',
      );
    }

    const state = randomBytes(24).toString('hex');
    const url = buildAuthUrl(state);

    const isHttps = env.WEB_BASE_URL.startsWith('https');

    const res = NextResponse.redirect(url);
    res.cookies.set(STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' || isHttps,
      path: '/',
      maxAge: STATE_TTL_S,
    });
    return res;
  } catch (error) {
    return fail(error);
  }
}
