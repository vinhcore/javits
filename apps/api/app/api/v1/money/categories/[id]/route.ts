import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';
import { z } from 'zod';

export const runtime = 'nodejs';

const UpdateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Tên không được để trống').optional(),
  icon: z.string().trim().optional(),
  targetPercent: z.number().min(0).max(100).optional(),
  budgetCap: z.number().min(0).nullable().optional(),
});

/**
 * PATCH /api/v1/money/categories/[id]
 * Cập nhật hạng mục (và tùy chọn định mức ngân sách).
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = params;
    const body = UpdateCategorySchema.parse(await req.json());

    // 1. Kiểm tra quyền sở hữu
    const existing = await db.category.findUnique({
      where: { id },
    });

    if (!existing || existing.userId !== userId) {
      throw new Error('Không tìm thấy hạng mục hoặc không có quyền truy cập');
    }

    // 2. Nếu đổi tên, kiểm tra trùng lặp tên
    if (body.name && body.name.toLowerCase() !== existing.name.toLowerCase()) {
      const nameCheck = await db.category.findFirst({
        where: {
          userId,
          name: {
            equals: body.name,
            mode: 'insensitive',
          },
        },
      });
      if (nameCheck) {
        throw new Error('Hạng mục với tên này đã tồn tại');
      }
    }

    // 3. Cập nhật Category
    const updatedCategory = await db.category.update({
      where: { id },
      data: {
        name: body.name ?? undefined,
        icon: body.icon ?? undefined,
        targetPercent: body.targetPercent ?? undefined,
      },
    });

    // 4. Xử lý Budget nếu được gửi lên
    if (body.budgetCap === null || body.budgetCap === 0) {
      // Xóa ngân sách
      await db.budget.deleteMany({
        where: {
          userId,
          categoryId: id,
          period: 'MONTH',
        },
      });
    } else if (body.budgetCap !== undefined) {
      // Cập nhật hoặc tạo mới ngân sách
      await db.budget.upsert({
        where: {
          userId_categoryId_period: {
            userId,
            categoryId: id,
            period: 'MONTH',
          },
        },
        create: {
          userId,
          categoryId: id,
          amount: body.budgetCap,
          period: 'MONTH',
        },
        update: {
          amount: body.budgetCap,
        },
      });
    }

    return ok(updatedCategory);
  } catch (error) {
    console.error('[CATEGORIES_PATCH]', error);
    return fail(error);
  }
}

/**
 * DELETE /api/v1/money/categories/[id]
 * Xóa hạng mục (chỉ áp dụng cho hạng mục tùy chỉnh tự tạo, không xóa được hạng mục mặc định).
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = params;

    // 1. Kiểm tra quyền sở hữu
    const existing = await db.category.findUnique({
      where: { id },
    });

    if (!existing || existing.userId !== userId) {
      throw new Error('Không tìm thấy hạng mục hoặc không có quyền truy cập');
    }

    // 2. Không cho phép xóa hạng mục mặc định (có code)
    if (existing.code !== null) {
      throw new Error('Không thể xóa hạng mục mặc định của hệ thống');
    }

    // 3. Thực hiện xóa (database cascade sẽ xóa budget và set null categoryId ở expenses)
    await db.category.delete({
      where: { id },
    });

    return ok({ success: true });
  } catch (error) {
    console.error('[CATEGORIES_DELETE]', error);
    return fail(error);
  }
}
