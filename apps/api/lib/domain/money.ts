import { startOfMonth, endOfMonth } from 'date-fns';
import { BudgetPeriod } from '@prisma/client';
import { db } from '../db';
import { seedDefaultCategories } from './category';

/**
 * Money domain — budget tracking and financial reporting.
 */

export interface BudgetStatus {
  categoryId: string;
  categoryName: string;
  categoryCode: string | null;
  spent: number;
  budgetCap: number | null;
  percentUsed: number | null;
  isOverBudget: boolean;
  targetPercent: number | null;
  categoryIcon: string | null;
}

export interface MonthlyFinancialSummary {
  period: string; // YYYY-MM
  userName: string | null;
  totalSpent: number;
  totalBudget: number;
  totalRemaining: number;
  todayTotal: number;
  categories: BudgetStatus[];
  savingsSpent: number;
  savingsBudget: number | null;
  totalIncome: number;
}

/**
 * Get financial summary for a specific month.
 * Calculates spending per category and compares against Budget caps.
 */
export async function getMonthlyFinancialSummary(
  userId: string,
  monthOffset: number = 0, // 0 = current month, -1 = last month
  year?: number,
  month?: number,
): Promise<MonthlyFinancialSummary> {
  // Automatically migrate/align default categories for the user
  await seedDefaultCategories(userId);

  const now = new Date();
  let targetDate: Date;
  if (year !== undefined && month !== undefined) {
    targetDate = new Date(year, month - 1, 1);
  } else {
    targetDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  }
  const start = startOfMonth(targetDate);
  const end = endOfMonth(targetDate);
  const periodStr = `${targetDate.getFullYear()}-${(targetDate.getMonth() + 1)
    .toString()
    .padStart(2, '0')}`;

  // 1. Get user (for totalBudget), all categories, and all incomes for the period
  const [user, categories, incomes] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { totalBudget: true, name: true } }),
    db.category.findMany({
      where: { userId },
      include: {
        budgets: {
          where: { period: 'MONTH' },
        },
      },
    }),
    db.income.findMany({
      where: {
        userId,
        receivedAt: { gte: start, lte: end },
      },
      select: {
        amount: true,
      },
    }),
  ]);

  const totalIncome = incomes.reduce((acc, inc) => acc + Number(inc.amount), 0);

  // 2. Get all expenses for the period
  const expenses = await db.expense.findMany({
    where: {
      userId,
      spentAt: { gte: start, lte: end },
    },
    select: {
      amount: true,
      categoryId: true,
    },
  });

  const totalSpent = expenses.reduce((acc, exp) => acc + Number(exp.amount), 0);

  // 3. Map categories to summary status
  const summaryCategories: BudgetStatus[] = categories.map((cat) => {
    const spent = expenses
      .filter((exp) => exp.categoryId === cat.id)
      .reduce((acc, exp) => acc + Number(exp.amount), 0);

    const budget = cat.budgets[0];
    let budgetCap = budget ? Number(budget.amount) : null;

    // Fallback: If no explicit budget, use targetPercent of user's totalBudget
    if (budgetCap === null && user?.totalBudget && cat.targetPercent) {
      budgetCap = (Number(user.totalBudget) * cat.targetPercent) / 100;
    }

    const percentUsed = budgetCap ? (spent / budgetCap) * 100 : null;

    return {
      categoryId: cat.id,
      categoryName: cat.name,
      categoryCode: cat.code,
      spent,
      budgetCap,
      percentUsed,
      isOverBudget: budgetCap ? spent > budgetCap : false,
      targetPercent: cat.targetPercent,
      categoryIcon: cat.icon,
    };
  });

  // 4. Add "Uncategorized" if there are expenses without category
  const uncategorizedSpent = expenses
    .filter((exp) => !exp.categoryId)
    .reduce((acc, exp) => acc + Number(exp.amount), 0);

  if (uncategorizedSpent > 0) {
    summaryCategories.push({
      categoryId: 'uncategorized',
      categoryName: 'Chưa phân loại',
      categoryCode: null,
      spent: uncategorizedSpent,
      budgetCap: null,
      percentUsed: null,
      isOverBudget: false,
      targetPercent: null,
      categoryIcon: '❓',
    });
  }

  // 5. Get today's total
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayExpenses = await db.expense.aggregate({
    where: {
      userId,
      spentAt: { gte: todayStart },
    },
    _sum: { amount: true },
  });
  const todayTotal = Number(todayExpenses._sum.amount || 0);

  // 6. Calculate totals
  // Use user.totalBudget if set, otherwise sum of category budgets
  const userTotalBudget = user?.totalBudget ? Number(user.totalBudget) : 0;
  const categoriesSumBudget = summaryCategories.reduce((acc, cat) => acc + (cat.budgetCap || 0), 0);
  const totalBudget = userTotalBudget > 0 ? userTotalBudget : categoriesSumBudget;
  const totalRemaining = totalBudget - totalSpent;

  // 7. Extract savings info
  const savingsCat = summaryCategories.find((c) => c.categoryCode === 'savings');
  const savingsSpent = savingsCat?.spent || 0;
  const savingsBudget = savingsCat?.budgetCap || null;

  return {
    period: periodStr,
    userName: user?.name || null,
    totalSpent,
    totalBudget,
    totalRemaining,
    todayTotal,
    categories: summaryCategories.sort((a, b) => b.spent - a.spent),
    savingsSpent,
    savingsBudget,
    totalIncome,
  };
}

// =====================================================================
// Budget warning after expense
// =====================================================================

export interface BudgetWarning {
  /** Human-readable warning message, null if no warning needed. */
  message: string | null;
  /** Category-level percent used (null if no category budget). */
  categoryPercent: number | null;
  /** Total-level percent used (null if no total budget). */
  totalPercent: number | null;
}

/**
 * Check budget status after an expense is recorded.
 * Returns a warning if:
 * - Category spending >= 80% of its budget cap
 * - Total spending >= 80% of total budget
 * - Either is exceeded (> 100%)
 */
export async function getBudgetWarning(
  userId: string,
  categoryId: string | null,
  /** Pass a pre-fetched summary to avoid a redundant DB round-trip. */
  prefetchedSummary?: MonthlyFinancialSummary,
): Promise<BudgetWarning> {
  const summary = prefetchedSummary ?? (await getMonthlyFinancialSummary(userId));
  const warnings: string[] = [];
  let categoryPercent: number | null = null;
  let totalPercent: number | null = null;

  // 1. Check category-level budget
  if (categoryId) {
    const catStatus = summary.categories.find((c) => c.categoryId === categoryId);
    if (catStatus && catStatus.budgetCap && catStatus.percentUsed !== null) {
      categoryPercent = catStatus.percentUsed;
      if (catStatus.percentUsed > 100) {
        warnings.push(
          `🚨 ${catStatus.categoryName}: đã VƯỢT ngân sách! (${catStatus.spent.toLocaleString('vi-VN')} / ${catStatus.budgetCap.toLocaleString('vi-VN')} VND — ${catStatus.percentUsed.toFixed(0)}%)`,
        );
      } else if (catStatus.percentUsed >= 80) {
        warnings.push(
          `⚠️ ${catStatus.categoryName}: sắp hết ngân sách (${catStatus.spent.toLocaleString('vi-VN')} / ${catStatus.budgetCap.toLocaleString('vi-VN')} VND — ${catStatus.percentUsed.toFixed(0)}%)`,
        );
      }
    }
  }

  // 2. Check total budget
  if (summary.totalBudget > 0) {
    totalPercent = (summary.totalSpent / summary.totalBudget) * 100;
    if (totalPercent > 100) {
      warnings.push(
        `🚨 Tổng chi tháng này đã VƯỢT ngân sách! (${summary.totalSpent.toLocaleString('vi-VN')} / ${summary.totalBudget.toLocaleString('vi-VN')} VND — ${totalPercent.toFixed(0)}%)`,
      );
    } else if (totalPercent >= 80) {
      const remaining = summary.totalBudget - summary.totalSpent;
      warnings.push(
        `⚠️ Tổng chi sắp đạt ngân sách (còn ${remaining.toLocaleString('vi-VN')} VND — ${totalPercent.toFixed(0)}%)`,
      );
    }
  }

  return {
    message: warnings.length > 0 ? warnings.join('\n') : null,
    categoryPercent,
    totalPercent,
  };
}

// =====================================================================
// Budget Management
// =====================================================================

/**
 * Upsert a budget for a category and period.
 */
export async function upsertBudget(
  userId: string,
  categoryId: string,
  amount: number,
  period: BudgetPeriod = 'MONTH',
) {
  return db.budget.upsert({
    where: {
      userId_categoryId_period: {
        userId,
        categoryId,
        period,
      },
    },
    update: {
      amount,
    },
    create: {
      userId,
      categoryId,
      amount,
      period,
    },
  });
}

/**
 * Update user's global total budget.
 */
export async function updateUserTotalBudget(userId: string, totalBudget: number | null) {
  return db.user.update({
    where: { id: userId },
    data: { totalBudget },
  });
}
