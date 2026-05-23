import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = params;
    const body = await req.json();

    const goal = await db.goal.findFirst({
      where: { id, userId },
    });

    if (!goal) {
      throw new Error('Goal not found');
    }

    const updatedGoal = await db.goal.update({
      where: { id },
      data: {
        title: body.title !== undefined ? body.title : undefined,
        description: body.description !== undefined ? body.description : undefined,
        currentLevel: body.currentLevel !== undefined ? body.currentLevel : undefined,
        status: body.status !== undefined ? body.status : undefined,
        startDate: body.startDate !== undefined ? (body.startDate ? new Date(body.startDate) : null) : undefined,
        endDate: body.endDate !== undefined ? (body.endDate ? new Date(body.endDate) : null) : undefined,
        ...(body.skillIds && Array.isArray(body.skillIds) && {
          skillNotes: {
            set: body.skillIds.map((id: string) => ({ id })),
          }
        }),
      },
    });

    return ok(updatedGoal);
  } catch (error) {
    console.error('[GOALS_PATCH]', error);
    return fail(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = params;

    const goal = await db.goal.findFirst({
      where: { id, userId },
    });

    if (!goal) {
      throw new Error('Goal not found');
    }

    const habits = await db.habit.findMany({
      where: { goalId: id, userId },
      select: { id: true }
    });

    const habitIds = habits.map(h => h.id);

    if (habitIds.length > 0) {
      await db.habitCheckin.deleteMany({
        where: { habitId: { in: habitIds } }
      });
      await db.habit.deleteMany({
        where: { id: { in: habitIds } }
      });
    }

    await db.goal.delete({
      where: { id },
    });

    return ok({ success: true });
  } catch (error) {
    console.error('[GOALS_DELETE]', error);
    return fail(error);
  }
}

