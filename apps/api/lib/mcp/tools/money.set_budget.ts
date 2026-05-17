import { z } from 'zod';
import { defineTool } from '../define';
import { db } from '../../db';

export const moneySetBudget = defineTool({
  name: 'money.set_budget',
  description: 'Thiết lập hoặc cập nhật định mức ngân sách cho một hạng mục chi tiêu.',
  schema: z.object({
    category_code: z.string().describe('Mã hạng mục (vd: daily_food, snacks, misc, ...). Dùng "misc" nếu là ngân sách chung.'),
    amount: z.number().gt(0).describe('Số tiền định mức mới.'),
  }),
  handler: async (ctx, input) => {
    const { category_code, amount } = input;
    const userId = ctx.userId;

    // Handle Global Budget independently
    if (category_code === 'total') {
      await db.user.update({
        where: { id: userId },
        data: { totalBudget: amount },
      });
      return {
        success: true,
        category_name: 'Ngân sách tổng',
        amount,
      };
    }

    // 1. Find category
    const category = await db.category.findUnique({
      where: { userId_code: { userId, code: category_code } },
    });

    if (!category) {
      throw new Error(`Không tìm thấy hạng mục với mã: ${category_code}`);
    }

    // 2. Upsert budget
    const budget = await db.budget.upsert({
      where: {
        userId_categoryId_period: {
          userId,
          categoryId: category.id,
          period: 'MONTH',
        },
      },
      create: {
        userId,
        categoryId: category.id,
        amount,
        period: 'MONTH',
      },
      update: {
        amount,
      },
    });

    return {
      success: true,
      category_name: category.name,
      amount: Number(budget.amount),
    };
  },
});
