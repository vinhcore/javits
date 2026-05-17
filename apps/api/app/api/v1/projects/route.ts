import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const projects = await db.project.findMany({
      where: { userId },
      include: { goal: { select: { title: true } }, tasks: true },
      orderBy: { createdAt: 'desc' },
    });
    return ok(projects);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = await req.json();
    const project = await db.project.create({
      data: {
        userId,
        name: body.name,
        description: body.description,
        deadline: body.deadline ? new Date(body.deadline) : null,
        goalId: body.goalId,
      },
    });
    return ok(project);
  } catch (error) {
    return fail(error);
  }
}
