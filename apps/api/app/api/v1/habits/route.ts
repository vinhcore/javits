import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';
import { startOfDay } from 'date-fns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const today = startOfDay(new Date());

    const habits = await db.habit.findMany({
      where: { userId },
      include: {
        checkins: {
          where: { date: today },
        },
        goal: {
          select: { title: true }
        }
      },
      orderBy: { createdAt: 'desc' },
    });

    // Map to include today's status in a simpler way
    const result = habits.map(h => ({
      ...h,
      todayCheckin: h.checkins[0] || null,
    }));

    return ok(result);
  } catch (error) {
    console.error('[HABITS_GET]', error);
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = await req.json();
    
    if (!body.title) {
      throw new Error('Title is required');
    }

    const habit = await db.habit.create({
      data: {
        userId,
        goalId: body.goalId || null,
        title: body.title,
        description: body.description,
        cadence: body.cadence || 'DAILY',
      },
    });
    return ok(habit);
  } catch (error) {
    console.error('[HABITS_POST]', error);
    return fail(error);
  }
}
