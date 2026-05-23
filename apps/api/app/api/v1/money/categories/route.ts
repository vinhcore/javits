import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';
import { z } from 'zod';

export const runtime = 'nodejs';

const CreateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên hạng mục không được để trống'),
  icon: z.string().trim().default('📦'),
  targetPercent: z.number().min(0).max(100).optional().default(0),
  budgetCap: z.number().min(0).optional(),
});

/**
 * POST /api/v1/money/categories
 * Tạo một hạng mục chi tiêu tùy chỉnh mới.
 */
export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = CreateCategorySchema.parse(await req.json());

    // Kiểm tra tên hạng mục đã tồn tại chưa
    const existing = await db.category.findFirst({
      where: {
        userId,
        name: {
          equals: body.name,
          mode: 'insensitive',
        },
      },
    });

    if (existing) {
      throw new Error('Hạng mục này đã tồn tại');
    }

    // Tạo category mới
    const category = await db.category.create({
      data: {
        userId,
        name: body.name,
        icon: body.icon,
        targetPercent: body.targetPercent,
      },
    });

    // Nếu có budgetCap, tạo Budget tương ứng
    if (body.budgetCap !== undefined && body.budgetCap > 0) {
      await db.budget.create({
        data: {
          userId,
          categoryId: category.id,
          amount: body.budgetCap,
          period: 'MONTH',
        },
      });
    }

    return ok(category, { status: 201 });
  } catch (error) {
    console.error('[CATEGORIES_POST]', error);
    return fail(error);
  }
}
