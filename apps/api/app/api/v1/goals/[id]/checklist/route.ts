import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { ok, fail } from '@/lib/http/response';
import {
  getOrCreateTodayChecklist,
  regenerateTodayChecklist,
  getChecklistHistory,
} from '@/lib/domain/goal-checklist';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/goals/[id]/checklist
 * Returns today's checklist (auto-generates if missing).
 * Query param ?history=1 returns last 7 days instead.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id: goalId } = params;
    const url = new URL(req.url);
    const history = url.searchParams.get('history') === '1';

    if (history) {
      const data = await getChecklistHistory(goalId, userId, 7);
      return ok(data);
    }

    const checklist = await getOrCreateTodayChecklist(goalId, userId);
    return ok(checklist);
  } catch (error) {
    return fail(error);
  }
}

/**
 * POST /api/v1/goals/[id]/checklist
 * Force-regenerate today's checklist.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id: goalId } = params;

    const checklist = await regenerateTodayChecklist(goalId, userId);
    return ok(checklist);
  } catch (error) {
    return fail(error);
  }
}
