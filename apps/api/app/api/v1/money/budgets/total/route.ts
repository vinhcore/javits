import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { updateUserTotalBudget } from '@/lib/domain/money';
import { ok, fail } from '@/lib/http/response';
import { z } from 'zod';

export const runtime = 'nodejs';

const UpdateTotalBudgetSchema = z.object({
  totalBudget: z.number().min(0).nullable(),
});

/**
 * PATCH /api/v1/money/budgets/total
 * Cập nhật tổng ngân sách của người dùng.
 */
export async function PATCH(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = await req.json();
    
    const { totalBudget } = UpdateTotalBudgetSchema.parse(body);
    
    const user = await updateUserTotalBudget(userId, totalBudget);
    
    return ok({ totalBudget: user.totalBudget });
  } catch (error) {
    return fail(error);
  }
}
