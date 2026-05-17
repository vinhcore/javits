import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';
import { startOfMonth, endOfMonth } from 'date-fns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const goals = await db.goal.findMany({
      where: { userId },
      include: { 
        projects: true,
        _count: {
          select: { habits: true }
        }
      },
      orderBy: { createdAt: 'desc' },
    });
    return ok(goals);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = await req.json();

    const now = new Date();
    const start = startOfMonth(now);
    const end = endOfMonth(now);

    const existingGoalThisMonth = await db.goal.findFirst({
      where: {
        userId,
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    });

    if (existingGoalThisMonth) {
      throw new Error('Mỗi tháng bạn chỉ được tạo tối đa 1 mục tiêu học tập để đảm bảo tập trung tối đa!');
    }

    const goal = await db.goal.create({
      data: {
        userId,
        title: body.title,
        description: body.description,
        currentLevel: body.currentLevel,
      },
    });
    return ok(goal);
  } catch (error) {
    return fail(error);
  }
}

