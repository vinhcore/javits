import { defineTool } from '../define';
import { smartAddExpense, smartAddExpenseSchema } from '../../domain/expense';
import { getBudgetWarning, getMonthlyFinancialSummary } from '../../domain/money';

export const expenseSmartAdd = defineTool({
  name: 'expense.smart_add',
  description:
    'Parse a free-text message via the user-configured LLM and save the resulting expense. Returns the saved row plus the classifier output (amount, category_code, note) so the caller can confirm.',
  schema: smartAddExpenseSchema,
  handler: async (ctx, input) => {
    const { expense, classified } = await smartAddExpense(ctx.userId, input);

    // Fetch monthly summary to calculate exact remaining values
    const summary = await getMonthlyFinancialSummary(ctx.userId);
    const warning = await getBudgetWarning(ctx.userId, expense.categoryId, summary);

    // Resolve specific category limits
    const catStatus = summary.categories.find((c) => c.categoryId === expense.categoryId);
    const categoryRemaining = catStatus && catStatus.budgetCap !== null
      ? catStatus.budgetCap - catStatus.spent
      : null;
    const categoryLimit = catStatus ? catStatus.budgetCap : null;

    return {
      expense: {
        id: expense.id,
        amount: expense.amount.toString(),
        currency: expense.currency,
        category: expense.category
          ? {
              name: expense.category.name,
              code: expense.category.code,
              icon: expense.category.icon,
            }
          : null,
        note: expense.note,
        spentAt: expense.spentAt.toISOString(),
      },
      classified,
      budgetWarning: warning.message,
      categoryRemaining,
      categoryLimit,
      totalRemaining: summary.totalRemaining,
      totalBudget: summary.totalBudget,
    };
  },
});
