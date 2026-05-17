import { defineTool } from '../define';
import { createIncome, createIncomeSchema } from '../../domain/income';
import { getMonthlyFinancialSummary } from '../../domain/money';

export const incomeAdd = defineTool({
  name: 'income.add',
  description: 'Record a new income for the authenticated user.',
  schema: createIncomeSchema,
  handler: async (ctx, input) => {
    const inc = await createIncome(ctx.userId, input);

    // Fetch monthly summary to calculate exact remaining values
    const summary = await getMonthlyFinancialSummary(ctx.userId);

    return {
      id: inc.id,
      amount: inc.amount.toString(),
      currency: inc.currency,
      note: inc.note,
      receivedAt: inc.receivedAt.toISOString(),
      totalRemaining: summary.totalRemaining,
      totalBudget: summary.totalBudget,
      totalIncome: summary.totalIncome,
    };
  },
});
