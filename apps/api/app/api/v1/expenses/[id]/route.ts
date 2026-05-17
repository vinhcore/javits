import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { Errors } from '@/lib/http/error';
import { fail, ok } from '@/lib/http/response';
import { generateObsidianMarkdown } from '@/lib/domain/expense';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/expenses/[id]
 * Fetch a single expense, scoped to user, with dynamic Obsidian Markdown.
 */
export async function GET(req: NextRequest, ctx: { params: { id: string } }) {
  try {
    const { userId } = await authenticateUser(req);
    
    const expense = await db.expense.findFirst({
      where: {
        id: ctx.params.id,
        userId,
      },
      include: {
        category: true,
      },
    });

    if (!expense) {
      throw Errors.notFound('Expense not found');
    }

    const markdown = generateObsidianMarkdown(expense);

    return ok({
      expense: {
        ...expense,
        amount: expense.amount.toString(),
      },
      markdown,
    });
  } catch (error) {
    return fail(error);
  }
}
