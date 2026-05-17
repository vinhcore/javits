import { z } from 'zod';
import { defineTool } from '../define';
import { chatWithExpert } from '../../domain/chat';

/**
 * expert.chat — Giao tiếp với Multi-agent system.
 * Bot gọi tool này để nhận câu trả lời từ expert tương ứng.
 */
export const expertChat = defineTool({
  name: 'expert.chat',
  description:
    'Gửi tin nhắn cho hệ thống Expert để nhận phản hồi theo domain tương ứng (Money, Goal-Habit, PM, Concierge).',
  schema: z.object({
    message: z.string().trim().min(1).max(2000),
  }),
  handler: async (ctx, input) => {
    const result = await chatWithExpert(ctx.userId, input.message);
    return result;
  },
});
