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

    const project = await db.project.update({
      where: { id, userId },
      data: {
        name: body.name,
        description: body.description,
        status: body.status,
        deadline: body.deadline ? new Date(body.deadline) : undefined,
        goalId: body.goalId,
      },
    });

    return ok(project);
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

    await db.project.delete({
      where: { id, userId },
    });

    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
