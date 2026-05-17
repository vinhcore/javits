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

    const task = await db.task.update({
      where: { id, userId },
      data: {
        title: body.title,
        description: body.description,
        status: body.status,
        priority: body.priority,
        dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
      },
    });

    return ok(task);
  } catch (error) {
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

    await db.task.delete({
      where: { id, userId },
    });

    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
