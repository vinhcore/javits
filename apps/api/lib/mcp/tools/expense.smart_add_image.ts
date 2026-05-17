import { defineTool } from '../define';
import { smartAddExpenseFromImage, smartAddImageExpenseSchema } from '../../domain/expense';
import { getBudgetWarning, getMonthlyFinancialSummary } from '../../domain/money';

export const expenseSmartAddImage = defineTool({
  name: 'expense.smart_add_image',
  description:
    'Parse an expense receipt or item image (base64) along with an optional caption text using the user-configured multimodal LLM, and save the resulting expense. Returns the saved row plus classification output.',
  schema: smartAddImageExpenseSchema,
  handler: async (ctx, input) => {
    const { expense, classified } = await smartAddExpenseFromImage(ctx.userId, input);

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
