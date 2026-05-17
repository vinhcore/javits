import { z } from 'zod';
import { defineTool } from '../define';
import { getMonthlyFinancialSummary } from '../../domain/money';

/**
 * money.get_summary — Lấy báo cáo chi tiêu và ngân sách tháng.
 * Dùng bởi Money Expert để trả lời các câu hỏi về tình hình tài chính.
 */
export const moneyGetSummary = defineTool({
  name: 'money.get_summary',
  description: 'Lấy báo cáo chi tiêu và tình hình ngân sách (tháng hiện tại hoặc tháng trước).',
  schema: z.object({
    monthOffset: z
      .number()
      .int()
      .min(-12)
      .max(0)
      .optional()
      .describe('0 cho tháng này, -1 cho tháng trước. Mặc định là 0.'),
  }),
  handler: async (ctx, input) => {
    const summary = await getMonthlyFinancialSummary(ctx.userId, input.monthOffset ?? 0);
    return summary;
  },
});
