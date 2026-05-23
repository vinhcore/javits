import type { NextRequest } from 'next/server';
import { verify as verifyHmac, type HmacHeaders } from '@/lib/auth/hmac';
import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http/response';
import { toZonedTime } from 'date-fns-tz';
import { getGmailSummary } from '@/lib/domain/gmail';
import { startOfDay } from 'date-fns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const bodyText = await req.text();
    const headers: HmacHeaders = {
      keyId: req.headers.get('x-key-id') ?? '',
      timestamp: req.headers.get('x-timestamp') ?? '',
      signature: req.headers.get('x-signature') ?? '',
    };
    const url = new URL(req.url);
    verifyHmac({ method: req.method, path: url.pathname, body: bodyText, headers });

    const timeZone = 'Asia/Ho_Chi_Minh';
    const now = new Date();
    const nowZoned = toZonedTime(now, timeZone);

    const currentHour = nowZoned.getHours();
    const currentMinute = nowZoned.getMinutes();

    // Fetch GoogleConnections that have enabled notifications and gmailSummaryTime set
    const connections = await db.googleConnection.findMany({
      where: {
        enableNotifications: true,
        gmailSummaryTime: { not: null },
      },
      include: {
        user: {
          include: { telegramLink: true },
        },
      },
    });

    const messagesToSend: Array<{ chatId: number; text: string }> = [];

    for (const conn of connections) {
      if (!conn.user.telegramLink?.chatId) continue;
      if (!conn.gmailSummaryTime) continue;

      const [targetHour, targetMinute] = conn.gmailSummaryTime.split(':').map(Number);
      if (targetHour === undefined || targetMinute === undefined) continue;

      // Check if current zoned time matches target notify time (allow a 5-minute window for cron jitter)
      const targetTimeMinutes = targetHour * 60 + targetMinute;
      const currentTimeMinutes = currentHour * 60 + currentMinute;
      const diff = currentTimeMinutes - targetTimeMinutes;

      // Check if it matches or falls within 0 to 5 minutes after targetTime
      const isTimeMatch = diff >= 0 && diff <= 5;

      if (isTimeMatch) {
        // Ensure we haven't already sent a summary today
        const lastSent = conn.lastSummarySentAt;
        if (lastSent) {
          const lastSentZoned = toZonedTime(lastSent, timeZone);
          const startOfSentDay = startOfDay(lastSentZoned);
          const startOfToday = startOfDay(nowZoned);
          if (startOfSentDay.getTime() === startOfToday.getTime()) {
            continue; // Already sent today
          }
        }

        // Generate summary
        const summary = await getGmailSummary(conn.userId);
        const text = `🏠 *Concierge*\n\nXin chào! Đây là bản tổng hợp Gmail hàng ngày của bạn:\n\n${summary}`;

        messagesToSend.push({
          chatId: Number(conn.user.telegramLink.chatId),
          text,
        });

        // Update lastSummarySentAt
        await db.googleConnection.update({
          where: { id: conn.id },
          data: { lastSummarySentAt: now },
        });

        // Log ConciergeEvent
        await db.conciergeEvent.create({
          data: {
            userId: conn.userId,
            sourceExpertType: 'CONCIERGE',
            eventType: 'GMAIL_SUMMARY',
            payload: { email: conn.email },
            scheduledFor: now,
            sentAt: now,
          },
        });
      }
    }

    return ok({ messages: messagesToSend });
  } catch (error) {
    return fail(error);
  }
}
