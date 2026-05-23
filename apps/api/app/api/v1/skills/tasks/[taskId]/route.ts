import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { ok, fail } from '@/lib/http/response';
import { db } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { taskId: string } }
) {
  try {
    const { userId } = await authenticateUser(req);
    const { taskId } = params;
    const body = await req.json();

    // Verify ownership of the skill task
    const task = await db.skillTask.findFirst({
      where: {
        id: taskId,
        subSkill: {
          skillNote: {
            userId,
          },
        },
      },
    });

    if (!task) {
      throw new Error('Skill task not found or unauthorized');
    }

    const updated = await db.skillTask.update({
      where: { id: taskId },
      data: {
        completed: body.completed !== undefined ? !!body.completed : undefined,
        title: body.title !== undefined ? body.title : undefined,
      },
    });

    return ok(updated);
  } catch (error) {
    console.error('[SKILL_TASKS_PATCH]', error);
    return fail(error);
  }
}
