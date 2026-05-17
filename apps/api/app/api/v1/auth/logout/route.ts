import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { verifyRefresh } from '@/lib/auth/jwt';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ refresh: z.string().optional() });

/**
 * Best-effort logout: revoke the refresh token if provided.
 * Always returns 200 — client should delete tokens regardless.
 */
export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json().catch(() => ({})));

    if (body.refresh) {
      try {
        const claims = await verifyRefresh(body.refresh);
        await db.refreshToken.updateMany({
          where: { id: claims.jti, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      } catch {
        // Token invalid/expired — fine, client logging out anyway
      }
    }

    return ok({ logged_out: true });
  } catch (error) {
    return fail(error);
  }
}
