import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { ok, fail } from '@/lib/http/response';
import { toggleGoalDailyTask } from '@/lib/domain/goal-checklist';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * PATCH /api/v1/goals/tasks/[taskId]
 * Toggle or update the completed status of a GoalDailyTask.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { taskId: string } }
) {
  try {
    const { userId } = await authenticateUser(req);
    const { taskId } = params;
    const body = await req.json();

    const task = await toggleGoalDailyTask(taskId, userId, {
      completed: body.completed,
      userAnswer: body.userAnswer,
      userReason: body.userReason,
    });
    return ok(task);
  } catch (error) {
    return fail(error);
  }
}
