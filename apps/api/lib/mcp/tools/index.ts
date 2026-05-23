/**
 * Tool registry — thêm tool mới vào array dưới đây.
 * Naming: `<resource>.<action>` (vd: `expense.add`, `habit.checkin`).
 */
import type { ToolDef } from '../define';
import { expenseAdd } from './expense.add';
import { expenseList } from './expense.list';
import { expenseSmartAdd } from './expense.smart_add';
import { expenseSmartAddImage } from './expense.smart_add_image';
import { expenseUndo } from './expense.undo';
import { expertRoute } from './expert.route';
import { expertChat } from './expert.chat';

import { moneyGetSummary } from './money.get_summary';
import { moneySetBudget } from './money.set_budget';

import { incomeAdd } from './income.add';
import { incomeList } from './income.list';
import { gmailGetSummary } from './gmail.get_summary';

export const tools: ReadonlyArray<ToolDef> = [
  expenseAdd,
  expenseList,
  expenseSmartAdd,
  expenseSmartAddImage,
  expenseUndo,
  expertRoute,
  expertChat,
  moneyGetSummary,
  moneySetBudget,
  incomeAdd,
  incomeList,
  gmailGetSummary,
];

