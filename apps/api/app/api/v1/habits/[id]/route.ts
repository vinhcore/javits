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

    const habit = await db.habit.findFirst({
      where: { id, userId },
    });

    if (!habit) {
      throw new Error('Habit not found');
    }

    const updatedHabit = await db.habit.update({
      where: { id },
      data: {
        title: body.title !== undefined ? body.title : undefined,
        description: body.description !== undefined ? body.description : undefined,
        cadence: body.cadence !== undefined ? body.cadence : undefined,
      },
    });

    return ok(updatedHabit);
  } catch (error) {
    console.error('[HABITS_PATCH]', error);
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

    const habit = await db.habit.findFirst({
      where: { id, userId },
    });

    if (!habit) {
      throw new Error('Habit not found');
    }

    await db.habitCheckin.deleteMany({
      where: { habitId: id },
    });

    await db.habit.delete({
      where: { id },
    });

    return ok({ success: true });
  } catch (error) {
    console.error('[HABITS_DELETE]', error);
    return fail(error);
  }
}

