import { z } from 'zod';
import { defineTool } from '../define';
import { getGmailSummary } from '../../domain/gmail';

/**
 * gmail.get_summary — Lấy và tóm tắt danh sách email chưa đọc gần đây.
 */
export const gmailGetSummary = defineTool({
  name: 'gmail.get_summary',
  description: 'Lấy danh sách các email chưa đọc gần đây từ Gmail của user và tổng hợp lại các email quan trọng bằng LLM.',
  schema: z.object({
    limit: z.number().int().min(1).max(50).default(10).optional(),
  }),
  handler: async (ctx, input) => {
    const summary = await getGmailSummary(ctx.userId, input.limit ?? 10);
    return { summary };
  },
});
