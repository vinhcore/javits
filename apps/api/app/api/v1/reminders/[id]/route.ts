import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http/response';
import { updateReminderSchema, updateReminder } from '@/lib/domain/reminder';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = params;

    // Verify ownership
    const reminder = await db.reminder.findUnique({
      where: { id },
    });

    if (!reminder || reminder.userId !== userId) {
      return fail(new Error('Not found'));
    }

    await db.reminder.delete({
      where: { id },
    });

    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = params;

    const body = updateReminderSchema.parse(await req.json());
    const reminder = await updateReminder(userId, id, body);

    return ok({ reminder });
  } catch (error) {
    return fail(error);
  }
}
