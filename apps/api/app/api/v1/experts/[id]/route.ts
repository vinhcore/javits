import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { getExpert, updateExpert, updateExpertSchema } from '@/lib/domain/expert';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET    /api/v1/experts/:id    — fetch one
 * PATCH  /api/v1/experts/:id    — update prompt and/or isEnabled (Train UI)
 *
 * Ownership enforced inside domain — non-owner sees 404 (no leakage).
 */

export async function GET(req: NextRequest, ctx: { params: { id: string } }) {
  try {
    const { userId } = await authenticateUser(req);
    const expert = await getExpert(userId, ctx.params.id);
    return ok({ expert });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(req: NextRequest, ctx: { params: { id: string } }) {
  try {
    const { userId } = await authenticateUser(req);
    const body = updateExpertSchema.parse(await req.json());
    const expert = await updateExpert(userId, ctx.params.id, body);
    return ok({ expert });
  } catch (error) {
    return fail(error);
  }
}
