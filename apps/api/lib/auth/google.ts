import { SignJWT, jwtVerify } from 'jose';
import { env } from '../env';
import { Errors } from '../http/error';

/**
 * Google OAuth 2.0 — minimal helpers for the Authorization Code flow.
 *
 * Spec: https://developers.google.com/identity/protocols/oauth2/web-server
 *
 * Flow:
 *   1. Web calls GET /api/v1/auth/google → backend redirects to Google with
 *      `state` (CSRF) + scopes (openid email profile).
 *   2. Google redirects user back to GOOGLE_REDIRECT_URI?code=...&state=...
 *   3. Backend verifies state, exchanges code for tokens, fetches profile,
 *      finds/creates user, issues our own JWT, redirects to web callback.
 */

export interface GoogleProfile {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

const AUTH_BASE = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

const stateSecret = new TextEncoder().encode(env.JWT_SECRET);

export interface OAuthStatePayload {
  userId?: string;
  action: string;
  nonce: string;
}

export async function signOAuthState(payload: OAuthStatePayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('10m') // 10 min TTL
    .sign(stateSecret);
}

export async function verifyOAuthState(state: string): Promise<OAuthStatePayload> {
  const { payload } = await jwtVerify(state, stateSecret, { algorithms: ['HS256'] });
  return payload as unknown as OAuthStatePayload;
}

export function isGoogleConfigured(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function buildAuthUrl(state: string, isOfflineConsent = false): string {
  if (!isGoogleConfigured()) {
    throw Errors.serviceUnavailable('Google OAuth not configured');
  }
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    redirect_uri: env.GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: isOfflineConsent
      ? 'openid email profile https://www.googleapis.com/auth/gmail.readonly'
      : 'openid email profile',
    state,
    access_type: isOfflineConsent ? 'offline' : 'online',
    prompt: isOfflineConsent ? 'consent' : 'select_account',
  });
  return `${AUTH_BASE}?${params.toString()}`;
}

export async function exchangeCode(
  code: string,
): Promise<{ access_token: string; refresh_token?: string; expires_in?: number; id_token?: string }> {
  if (!isGoogleConfigured()) {
    throw Errors.serviceUnavailable('Google OAuth not configured');
  }
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    client_secret: env.GOOGLE_CLIENT_SECRET!,
    code,
    grant_type: 'authorization_code',
    redirect_uri: env.GOOGLE_REDIRECT_URI,
  });

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw Errors.unauthorized(`Google token exchange failed: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    id_token?: string;
  };
}

export async function refreshAccessToken(
  refreshToken: string,
): Promise<{ access_token: string; expires_in: number }> {
  if (!isGoogleConfigured()) {
    throw Errors.serviceUnavailable('Google OAuth not configured');
  }
  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    client_secret: env.GOOGLE_CLIENT_SECRET!,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw Errors.unauthorized(`Google token refresh failed: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as { access_token: string; expires_in: number };
}

export async function fetchProfile(accessToken: string): Promise<GoogleProfile> {
  const res = await fetch(USERINFO_URL, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw Errors.unauthorized('Could not fetch Google profile');
  }
  return (await res.json()) as GoogleProfile;
}
