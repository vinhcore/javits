import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import {
  createIncome,
  createIncomeSchema,
  listIncomes,
  listIncomesSchema,
} from '@/lib/domain/income';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/incomes?from=&to=&limit=
 * POST /api/v1/incomes { amount, currency?, note?, receivedAt?, source? }
 *
 * Auth: JWT (web client). Bot uses MCP tools instead.
 */

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const url = new URL(req.url);
    const params = listIncomesSchema.parse(Object.fromEntries(url.searchParams));
    const incomes = await listIncomes(userId, params);

    return ok({
      incomes: incomes.map((i) => ({
        ...i,
        amount: i.amount.toString(),
      })),
    });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = createIncomeSchema.parse(await req.json());
    const income = await createIncome(userId, { ...body, source: body.source ?? 'WEB' });

    return ok(
      {
        income: { ...income, amount: income.amount.toString() },
      },
      { status: 201 },
    );
  } catch (error) {
    return fail(error);
  }
}
