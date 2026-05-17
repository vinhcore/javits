import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import {
  createExpense,
  createExpenseSchema,
  listExpenses,
  listExpensesSchema,
} from '@/lib/domain/expense';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/expenses?from=&to=&limit=
 * POST /api/v1/expenses { amount, currency?, category?, note?, spentAt?, source? }
 *
 * Auth: JWT (web client). Bot dùng `/api/mcp/tools/expense.*` thay vì endpoint này.
 */

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const url = new URL(req.url);
    const params = listExpensesSchema.parse(Object.fromEntries(url.searchParams));
    const expenses = await listExpenses(userId, params);

    return ok({
      expenses: expenses.map((e) => ({
        ...e,
        amount: e.amount.toString(),
      })),
    });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = createExpenseSchema.parse(await req.json());
    const expense = await createExpense(userId, { ...body, source: body.source ?? 'WEB' });

    return ok(
      {
        expense: { ...expense, amount: expense.amount.toString() },
      },
      { status: 201 },
    );
  } catch (error) {
    return fail(error);
  }
}
