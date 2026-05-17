import { z } from 'zod';
import { defineTool } from '../define';
import { db } from '../../db';

/**
 * expense.undo — xóa khoản chi tiêu gần nhất của user.
 * Chỉ xóa khoản được ghi trong 10 phút gần đây để tránh undo nhầm.
 */
export const expenseUndo = defineTool({
  name: 'expense.undo',
  description: 'Xóa khoản chi tiêu gần nhất (tối đa 10 phút trước). Trả về khoản đã xóa hoặc null nếu không có gì để undo.',
  schema: z.object({}),
  handler: async (ctx) => {
    const TEN_MINUTES_AGO = new Date(Date.now() - 10 * 60 * 1000);

    const last = await db.expense.findFirst({
      where: {
        userId: ctx.userId,
        createdAt: { gte: TEN_MINUTES_AGO },
      },
      orderBy: { createdAt: 'desc' },
      include: { category: true },
    });

    if (!last) {
      return { deleted: null, message: 'Không có khoản chi nào trong 10 phút vừa rồi để undo.' };
    }

    await db.expense.delete({ where: { id: last.id } });

    return {
      deleted: {
        id: last.id,
        amount: last.amount.toString(),
        currency: last.currency,
        category: last.category?.name ?? null,
        note: last.note,
        spentAt: last.spentAt.toISOString(),
      },
      message: `Đã xóa: ${Number(last.amount).toLocaleString('vi-VN')} VND${last.category ? ` · ${last.category.name}` : ''}.`,
    };
  },
});
