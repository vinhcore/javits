import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http/response';
import { generateObsidianMarkdown } from '@/lib/domain/expense';
import { format } from 'date-fns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/expenses/export
 * Retrieves all user expenses formatted as Obsidian notes with organized folder paths.
 */
export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);

    const expenses = await db.expense.findMany({
      where: { userId },
      include: { category: true },
      orderBy: { spentAt: 'desc' },
    });

    const notes = expenses.map((expense) => {
      const spentDate = new Date(expense.spentAt);
      const yearMonth = format(spentDate, 'yyyy-MM');
      const dateStr = format(spentDate, 'yyyy-MM-dd');
      const categoryCode = expense.category?.code || 'misc';
      const shortId = expense.id.split('-')[0] || expense.id.slice(0, 8);

      const path = `Expenses/${yearMonth}/${categoryCode}/${dateStr}_${shortId}.md`;
      const content = generateObsidianMarkdown(expense);

      return {
        id: expense.id,
        path,
        content,
      };
    });

    return ok({ notes });
  } catch (error) {
    return fail(error);
  }
}
