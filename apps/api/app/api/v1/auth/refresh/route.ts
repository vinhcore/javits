import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { createHash, randomUUID } from 'node:crypto';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { signAccess, signRefresh, verifyRefresh } from '@/lib/auth/jwt';
import { Errors } from '@/lib/http/error';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ refresh: z.string().min(1) });

/**
 * Refresh token rotation:
 *  1. Verify JWT signature.
 *  2. Lookup `RefreshToken` by jti — must exist, not revoked, hash matches.
 *  3. Revoke old, issue new pair.
 */
export async function POST(req: NextRequest) {
  try {
    const { refresh } = schema.parse(await req.json());

    const claims = await verifyRefresh(refresh).catch(() => {
      throw Errors.unauthorized('Invalid refresh token');
    });

    const tokenHash = createHash('sha256').update(refresh).digest('hex');
    const stored = await db.refreshToken.findUnique({ where: { id: claims.jti } });

    if (!stored || stored.revokedAt || stored.tokenHash !== tokenHash) {
      throw Errors.unauthorized('Refresh token revoked');
    }

    const user = await db.user.findUnique({ where: { id: claims.sub } });
    if (!user) throw Errors.unauthorized('User not found');

    const newJti = randomUUID();
    const newAccess = await signAccess({ sub: user.id, email: user.email });
    const newRefresh = await signRefresh({ sub: user.id, jti: newJti });

    await db.$transaction([
      db.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      db.refreshToken.create({
        data: {
          id: newJti,
          userId: user.id,
          tokenHash: createHash('sha256').update(newRefresh).digest('hex'),
          expiresAt: new Date(Date.now() + env.JWT_REFRESH_TTL * 1000),
        },
      }),
    ]);

    return ok({ access: newAccess, refresh: newRefresh });
  } catch (error) {
    return fail(error);
  }
}
