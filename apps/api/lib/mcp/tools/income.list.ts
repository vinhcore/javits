import { defineTool } from '../define';
import { listIncomes, listIncomesSchema } from '../../domain/income';

export const incomeList = defineTool({
  name: 'income.list',
  description: 'List recent incomes for the authenticated user.',
  schema: listIncomesSchema,
  handler: async (ctx, input) => {
    const items = await listIncomes(ctx.userId, input);
    return {
      items: items.map((i) => ({
        id: i.id,
        amount: i.amount.toString(),
        currency: i.currency,
        note: i.note,
        receivedAt: i.receivedAt.toISOString(),
      })),
    };
  },
});
