import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { createReminder, createReminderSchema, listReminders } from '@/lib/domain/reminder';
import { sendTelegramMessage } from '@/lib/domain/telegram';
import { env } from '@/lib/env';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const reminders = await listReminders(userId);
    return ok({ reminders });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = createReminderSchema.parse(await req.json());
    const reminder = await createReminder(userId, body);

    const dashboardUrl = env.WEB_BASE_URL.replace(/\/$/, '') + '/reminders';
    const markup = {
      inline_keyboard: [[
        { text: "Xem lịch nhắc nhở", web_app: { url: dashboardUrl } }
      ]]
    };
    await sendTelegramMessage(
      userId,
      `✅ Đã lưu lịch nhắc nhở: *${reminder.name}* (${reminder.time})`,
      markup
    );

    return ok({ reminder }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
