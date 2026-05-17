import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { deleteIncome, getIncome, updateIncome, updateIncomeSchema } from '@/lib/domain/income';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET    /api/v1/incomes/[id]
 * PATCH  /api/v1/incomes/[id]  { amount?, note?, receivedAt? }
 * DELETE /api/v1/incomes/[id]
 */

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    const { userId } = await authenticateUser(_req);
    const { id } = await ctx.params;
    const income = await getIncome(userId, id);
    return ok({ income: { ...income, amount: income.amount.toString() } });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = await ctx.params;
    const body = updateIncomeSchema.parse(await req.json());
    const income = await updateIncome(userId, id, body);
    return ok({ income: { ...income, amount: income.amount.toString() } });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const { userId } = await authenticateUser(_req);
    const { id } = await ctx.params;
    await deleteIncome(userId, id);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
