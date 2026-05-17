import { defineTool } from '../define';
import { createExpense, createExpenseSchema } from '../../domain/expense';
import { getBudgetWarning, getMonthlyFinancialSummary } from '../../domain/money';

export const expenseAdd = defineTool({
  name: 'expense.add',
  description: 'Record a new expense for the authenticated user.',
  schema: createExpenseSchema,
  handler: async (ctx, input) => {
    const exp = await createExpense(ctx.userId, input);

    // Fetch monthly summary to calculate exact remaining values
    const summary = await getMonthlyFinancialSummary(ctx.userId);
    const warning = await getBudgetWarning(ctx.userId, exp.categoryId, summary);

    // Resolve specific category limits
    const catStatus = summary.categories.find((c) => c.categoryId === exp.categoryId);
    const categoryRemaining = catStatus && catStatus.budgetCap !== null
      ? catStatus.budgetCap - catStatus.spent
      : null;
    const categoryLimit = catStatus ? catStatus.budgetCap : null;

    return {
      id: exp.id,
      amount: exp.amount.toString(),
      currency: exp.currency,
      category: exp.category?.name ?? null,
      note: exp.note,
      spentAt: exp.spentAt.toISOString(),
      budgetWarning: warning.message,
      categoryRemaining,
      categoryLimit,
      totalRemaining: summary.totalRemaining,
      totalBudget: summary.totalBudget,
    };
  },
});
