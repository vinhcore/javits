import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { getExpertsForUser } from '@/lib/domain/expert';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/experts
 * List all experts (built-in + custom) for the authenticated user.
 * Web "Phòng ban" dashboard renders these side-by-side.
 */
export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const experts = await getExpertsForUser(userId);
    return ok({ experts });
  } catch (error) {
    return fail(error);
  }
}
