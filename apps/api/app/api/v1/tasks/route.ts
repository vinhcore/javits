import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const tasks = await db.task.findMany({
      where: { userId },
      include: { project: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return ok(tasks);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = await req.json();
    const task = await db.task.create({
      data: {
        userId,
        projectId: body.projectId,
        title: body.title,
        description: body.description,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        priority: body.priority || 'MEDIUM',
      },
    });
    return ok(task);
  } catch (error) {
    return fail(error);
  }
}
