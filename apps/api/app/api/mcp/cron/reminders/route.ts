import type { NextRequest } from 'next/server';
import { verify as verifyHmac, type HmacHeaders } from '@/lib/auth/hmac';
import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http/response';
import { toZonedTime } from 'date-fns-tz';
import { differenceInMinutes, startOfDay, endOfDay } from 'date-fns';
import { env } from '@/lib/env';
import { getLLMForUser } from '@/lib/llm';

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
    const currentDayOfWeek = nowZoned.getDay(); // 0 = Sunday, 1 = Monday, ...

    // Find active reminders for today's day of week
    const reminders = await db.reminder.findMany({
      where: {
        isActive: true,
        daysOfWeek: { has: currentDayOfWeek },
      },
      include: {
        user: {
          include: { telegramLink: true }
        }
      }
    });

    const messagesToSend: Array<{ chatId: number; text: string; replyMarkup?: any }> = [];

    for (const reminder of reminders) {
      if (!reminder.user.telegramLink?.chatId) continue;

      // Check date boundaries if set
      if (reminder.startDate && startOfDay(nowZoned) < startOfDay(toZonedTime(reminder.startDate, timeZone))) {
        continue;
      }
      if (reminder.endDate && endOfDay(nowZoned) > endOfDay(toZonedTime(reminder.endDate, timeZone))) {
        continue;
      }

      const [hours, minutes] = reminder.time.split(':').map(Number);

      // Create a Date object for the reminder time TODAY in GMT+7
      const reminderTimeZoned = new Date(
        nowZoned.getFullYear(),
        nowZoned.getMonth(),
        nowZoned.getDate(),
        hours,
        minutes
      );

      const diffMins = differenceInMinutes(reminderTimeZoned, nowZoned);

      let shouldSend = false;
      let minutesBefore = 0;

      // We allow a small window of 2 minutes to catch cron jitter
      if (diffMins >= 58 && diffMins <= 62) {
        shouldSend = true;
        minutesBefore = 60;
      } else if (diffMins >= 28 && diffMins <= 32) {
        shouldSend = true;
        minutesBefore = 30;
      }

      if (shouldSend) {
        if (reminder.lastSentAt) {
          const sentDiffMins = Math.abs(differenceInMinutes(now, reminder.lastSentAt));
          if (sentDiffMins < 5) {
            continue; // Already sent recently
          }
        }

        // Generate message
        const text = `🏠 *Concierge*\n\nXin chào! Sự kiện **${reminder.name}** sẽ diễn ra vào **${reminder.time}** (trong ${minutesBefore} phút nữa). Bạn chuẩn bị nhé!`;

        messagesToSend.push({
          chatId: Number(reminder.user.telegramLink.chatId),
          text,
        });

        // Update lastSentAt
        await db.reminder.update({
          where: { id: reminder.id },
          data: { lastSentAt: new Date() }
        });

        // Optionally create ConciergeEvent for logging
        await db.conciergeEvent.create({
          data: {
            userId: reminder.userId,
            sourceExpertType: 'CONCIERGE',
            eventType: 'REMINDER',
            payload: { reminderId: reminder.id, name: reminder.name, minutesBefore },
            scheduledFor: now,
            sentAt: now,
          }
        });
      }
    }

    // ---------------------------------------------------------
    // CONTINUOUS NAGGING: Check for uncompleted Goal Checklists & Habits
    // ---------------------------------------------------------
    const today = startOfDay(nowZoned);
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    const users = await db.user.findMany({
      where: {
        telegramLink: { isNot: null },
      },
      include: {
        telegramLink: true,
      },
    });

    for (const user of users) {
      if (!user.telegramLink?.chatId) continue;

      // Check if user has been nagged recently (within last 1 hour)
      const lastNagEvent = await db.conciergeEvent.findFirst({
        where: {
          userId: user.id,
          eventType: 'DAILY_NAG',
          sentAt: { gte: oneHourAgo },
        },
      });
      if (lastNagEvent) continue;

      // Find uncompleted habits for today
      const habits = await db.habit.findMany({
        where: { userId: user.id },
        include: {
          checkins: {
            where: { date: today },
          },
        },
      });
      const uncompletedHabits = habits.filter((h) => h.checkins.length === 0);

      // Find today's uncompleted practice checklists
      const checklists = await db.goalDailyChecklist.findMany({
        where: {
          userId: user.id,
          date: today,
          tasks: { some: {} },
        },
        include: {
          goal: true,
          tasks: { orderBy: { createdAt: 'asc' } },
        },
      });

      let uncompletedPracticeTasks: any[] = [];
      let totalPracticeTasksCount = 0;
      let sampleGoalTitle = '';
      let sampleGoalLevel = '';

      for (const cl of checklists) {
        totalPracticeTasksCount += cl.tasks.length;
        const uncompleted = cl.tasks.filter((t) => !t.completed);
        uncompletedPracticeTasks.push(...uncompleted);
        if (uncompleted.length > 0 && !sampleGoalTitle) {
          sampleGoalTitle = cl.goal.title;
          sampleGoalLevel = cl.goal.currentLevel || 'chưa rõ';
        }
      }

      const hasUncompletedHabits = uncompletedHabits.length > 0;
      const hasUncompletedPractice = uncompletedPracticeTasks.length > 0;

      if (!hasUncompletedHabits && !hasUncompletedPractice) {
        continue; // Nothing to nag
      }

      // If we only have practice tasks to nag, ensure the checklist is at least 1 hour old
      if (hasUncompletedPractice && !hasUncompletedHabits) {
        const earliestChecklist = checklists.reduce(
          (min, cl) => (cl.createdAt < min ? cl.createdAt : min),
          new Date()
        );
        const minsSinceCreation = differenceInMinutes(now, earliestChecklist);
        if (minsSinceCreation < 60) continue;
      }

      // Time to nag!
      let text = '';
      try {
        const llm = await getLLMForUser(user.id);
        const contextItems = [];
        if (hasUncompletedHabits) {
          contextItems.push(`- Thói quen hàng ngày chưa check-in: ${uncompletedHabits.map((h) => `"${h.title}"`).join(', ')}`);
        }
        if (hasUncompletedPractice) {
          contextItems.push(`- Checklist thực hành chưa hoàn thành cho mục tiêu "${sampleGoalTitle}" (Trình độ: ${sampleGoalLevel}): ${uncompletedPracticeTasks.map((t) => `"${t.title}"`).join(', ')}`);
        }

        const prompt = `Bạn là một trợ lý AI đồng hành siêu lầy lội, hài hước và vô cùng quan tâm sát sao đến việc học tập và phát triển bản thân của học viên.
Học viên có các mục tiêu và nhiệm vụ cần hoàn thành hôm nay:
${contextItems.join('\n')}

Nhiệm vụ của bạn: Hãy viết một tin nhắn nhắc nhở, năn nỉ hoặc khích tướng học viên một cách thật hài hước, trêu chọc vui vẻ để họ mở ứng dụng ra làm bài và check-in ngay.
Phong cách:
- Có thể dùng giọng điệu năn nỉ, xin xỏ (ví dụ: "Năn nỉ đó học đi mà chủ nhân ơi...", "Chăm chỉ lên xíu đi mà làm ơn...")
- Hoặc dùng giọng khích tướng, trêu chọc hài hước (ví dụ: "Ủa học có 2 câu mất 5 phút còn không làm được, tui quá thất vọng về bạn á nha!", "Ủa trốn học đi chơi game hay ngủ rồi?", "Lười thế này thì bao giờ mới thành thạo đây...")
- Hãy sử dụng nhiều emoji cực kỳ dễ thương, ngộ nghĩnh và sinh động (ví dụ: 🥺, 👉👈, 😿, 🌸, ✨, 🧸, 🦖, 🐱, 💖) để làm tin nhắn thêm đáng yêu và thân thiện.
- Phải ngắn gọn dưới 150 từ, mang lại tiếng cười nhưng vẫn giữ sự động viên thân thiện.

Định dạng trả về:
Hãy trả về trực tiếp đoạn văn bản tin nhắn của bạn, không bọc trong dấu ngoặc kép, không chứa tiêu đề hay markdown code block. KHÔNG chèn thêm bất kỳ liên kết (URL), hình ảnh hay link web nào vào tin nhắn (hệ thống sẽ tự chèn nút bấm riêng ở dưới).`;

        const result = await llm.generate({
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.8,
        });
        text = `⚠️ **Lời Nhắn Từ Mentor Lầy Lội**\n\n${result.text.trim()}`;
      } catch (err) {
        const fallbacks = [
          `Năn nỉ đó, học đi mà! Có mấy việc cỏn con mất 5 phút thôi mà cứ để trôi qua hoài. 🥺`,
          `Học có mấy câu mất 5 phút còn không làm được, tui quá thất vọng à nha! Mau vô làm task đi bạn ơi! 😤`,
          `Ủa trốn đi đâu rồi? Trốn học đi chơi hay ngủ rồi? Mentor đang đợi mòn mỏi nè, vô hoàn thành đi! ⏱️`,
        ];
        const randomFallback = fallbacks[Math.floor(Math.random() * fallbacks.length)];
        text = `⚠️ **Trợ Lý Năn Nỉ**\n\n${randomFallback}`;
      }

      const webappUrl = `${env.WEB_BASE_URL.replace(/\/$/, '')}/mini/goal-checklist`;
      messagesToSend.push({
        chatId: Number(user.telegramLink.chatId),
        text,
        replyMarkup: {
          inline_keyboard: [
            [
              { text: '📋 Xem Checklist Nhiệm Vụ', web_app: { url: webappUrl } },
            ],
          ],
        },
      });

      // Update lastNaggedAt for checklists if any
      for (const cl of checklists) {
        await db.goalDailyChecklist.update({
          where: { id: cl.id },
          data: { lastNaggedAt: now },
        });
      }

      // Log ConciergeEvent to ensure 1-hour cooldown
      await db.conciergeEvent.create({
        data: {
          userId: user.id,
          sourceExpertType: 'CONCIERGE',
          eventType: 'DAILY_NAG',
          payload: {
            hasUncompletedHabits,
            hasUncompletedPractice,
            uncompletedHabitsCount: uncompletedHabits.length,
            uncompletedPracticeCount: uncompletedPracticeTasks.length,
          },
          scheduledFor: now,
          sentAt: now,
        },
      });
    }

    return ok({ messages: messagesToSend });
  } catch (error) {
    return fail(error);
  }
}
