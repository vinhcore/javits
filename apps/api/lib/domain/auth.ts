import { createHash, randomUUID } from 'node:crypto';
import { db } from '../db';
import { env } from '../env';
import { signAccess, signRefresh } from '../auth/jwt';
import type { GoogleProfile } from '../auth/google';

/**
 * Auth domain — JWT issuance + OAuth user resolution.
 */

export interface SessionTokens {
  user: { id: string; email: string; name: string | null };
  access: string;
  refresh: string;
}

/**
 * Issue a fresh access + refresh pair for a user. Persists the refresh
 * token hash so it can be revoked / rotated later.
 */
export async function issueSession(user: {
  id: string;
  email: string;
  name: string | null;
}): Promise<SessionTokens> {
  const jti = randomUUID();
  const access = await signAccess({ sub: user.id, email: user.email });
  const refresh = await signRefresh({ sub: user.id, jti });

  await db.refreshToken.create({
    data: {
      id: jti,
      userId: user.id,
      tokenHash: createHash('sha256').update(refresh).digest('hex'),
      expiresAt: new Date(Date.now() + env.JWT_REFRESH_TTL * 1000),
    },
  });

  return { user, access, refresh };
}

export interface ResolvedGoogleUser {
  id: string;
  email: string;
  name: string | null;
  /** True when this call created the User row — used by callers to seed defaults. */
  isNew: boolean;
}

/**
 * Resolve a Google profile to a Javits user — find by googleId, then by
 * email (link), else create new account with no password (OAuth-only).
 */
export async function findOrCreateGoogleUser(profile: GoogleProfile): Promise<ResolvedGoogleUser> {
  // 1) Match by googleId
  let user = await db.user.findUnique({ where: { googleId: profile.sub } });
  if (user) {
    // Refresh denormalized profile fields (name + avatar may change on Google side)
    if (
      (profile.name && profile.name !== user.name) ||
      (profile.picture && profile.picture !== user.avatarUrl)
    ) {
      user = await db.user.update({
        where: { id: user.id },
        data: {
          name: profile.name ?? user.name,
          avatarUrl: profile.picture ?? user.avatarUrl,
        },
      });
    }
    return { id: user.id, email: user.email, name: user.name, isNew: false };
  }

  const email = profile.email.toLowerCase();

  // 2) Link existing email-only account to this Google identity
  user = await db.user.findUnique({ where: { email } });
  if (user) {
    user = await db.user.update({
      where: { id: user.id },
      data: {
        googleId: profile.sub,
        avatarUrl: profile.picture ?? user.avatarUrl,
        name: user.name ?? profile.name ?? null,
      },
    });
    return { id: user.id, email: user.email, name: user.name, isNew: false };
  }

  // 3) New account — Google-only (no passwordHash)
  user = await db.user.create({
    data: {
      email,
      googleId: profile.sub,
      name: profile.name ?? null,
      avatarUrl: profile.picture ?? null,
    },
  });
  return { id: user.id, email: user.email, name: user.name, isNew: true };
}
