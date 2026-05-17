import { defineTool } from '../define';
import { listExpenses, listExpensesSchema } from '../../domain/expense';

export const expenseList = defineTool({
  name: 'expense.list',
  description: 'List recent expenses for the authenticated user.',
  schema: listExpensesSchema,
  handler: async (ctx, input) => {
    const items = await listExpenses(ctx.userId, input);
    return {
      items: items.map((e) => ({
        id: e.id,
        amount: e.amount.toString(),
        currency: e.currency,
        category: e.category?.name ?? null,
        note: e.note,
        spentAt: e.spentAt.toISOString(),
      })),
    };
  },
});
