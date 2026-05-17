import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';
import { startOfDay } from 'date-fns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const { habitId, status, date } = await req.json();
    
    if (!habitId) {
      throw new Error('Habit ID is required');
    }

    const checkinDate = date ? startOfDay(new Date(date)) : startOfDay(new Date());

    // Verify habit ownership
    const habit = await db.habit.findFirst({
      where: { id: habitId, userId },
    });
    if (!habit) {
      throw new Error('Habit not found');
    }

    // Toggle logic if status is not provided
    let finalStatus = status;
    if (!finalStatus) {
      const existing = await db.habitCheckin.findUnique({
        where: {
          habitId_date: {
            habitId,
            date: checkinDate,
          },
        },
      });
      finalStatus = existing ? null : 'COMPLETED';
    }

    if (finalStatus === null) {
      // Delete checkin if toggled off
      await db.habitCheckin.delete({
        where: {
          habitId_date: {
            habitId,
            date: checkinDate,
          },
        },
      });
      return ok({ status: null });
    }

    const checkin = await db.habitCheckin.upsert({
      where: {
        habitId_date: {
          habitId,
          date: checkinDate,
        },
      },
      update: { status: finalStatus },
      create: {
        habitId,
        date: checkinDate,
        status: finalStatus,
      },
    });

    return ok(checkin);
  } catch (error) {
    console.error('[HABIT_CHECKIN_POST]', error);
    return fail(error);
  }
}
