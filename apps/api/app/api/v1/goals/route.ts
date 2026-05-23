import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';
import { startOfMonth, endOfMonth } from 'date-fns';
import { AppError } from '@/lib/http/error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const goals = await db.goal.findMany({
      where: { userId },
      include: { 
        projects: true,
        skillNotes: true,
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
      throw new AppError('GOAL_LIMIT_EXCEEDED', 400, 'Vui lòng hoàn thành mục tiêu trước đó nhé! Để đảm bảo sự tập trung tốt nhất, mỗi tháng chúng ta chỉ nên tạo tối đa 1 mục tiêu học tập thôi bạn nha. Cố lên nào! 💪');
    }

    const startDate = body.startDate ? new Date(body.startDate) : null;
    const endDate = body.endDate ? new Date(body.endDate) : null;

    const goal = await db.goal.create({
      data: {
        userId,
        title: body.title,
        description: body.description,
        currentLevel: body.currentLevel,
        startDate,
        endDate,
        ...(body.skillIds && Array.isArray(body.skillIds) && body.skillIds.length > 0 && {
          skillNotes: {
            connect: body.skillIds.map((id: string) => ({ id })),
          }
        }),
      },
    });

    // Auto-create a daily reminder for this goal (08:00 every day)
    if (startDate && endDate) {
      await db.reminder.create({
        data: {
          userId,
          name: `🎯 Checklist học tập: ${goal.title}`,
          time: '08:00',
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          startDate,
          endDate,
          isActive: true,
        },
      });
    }

    return ok(goal);
  } catch (error) {
    return fail(error);
  }
}

