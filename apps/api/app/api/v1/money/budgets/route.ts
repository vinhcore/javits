import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { upsertBudget } from '@/lib/domain/money';
import { ok, fail } from '@/lib/http/response';
import { z } from 'zod';

export const runtime = 'nodejs';

const UpdateBudgetSchema = z.object({
  categoryId: z.string().uuid(),
  amount: z.number().min(0),
  period: z.enum(['WEEK', 'MONTH']).optional().default('MONTH'),
});

/**
 * PUT /api/v1/money/budgets
 * Cập nhật hoặc tạo mới ngân sách cho một hạng mục.
 */
export async function PUT(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = await req.json();
    
    const { categoryId, amount, period } = UpdateBudgetSchema.parse(body);
    
    const budget = await upsertBudget(userId, categoryId, amount, period);
    
    return ok(budget);
  } catch (error) {
    return fail(error);
  }
}
