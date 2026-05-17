import { db } from '../db';

/**
 * Category domain — bootstrap and lookup for the 6 default expense buckets.
 *
 * The closed list of codes lives here so the bot's keyword classifier
 * (apps/bot, planned) and the API can agree on the same identifiers.
 * See docs/expense-categories.md §6 for the source-of-truth mapping.
 */

export interface DefaultCategory {
  code: string;
  name: string;
  icon: string;
  targetPercent: number;
}

export const DEFAULT_CATEGORIES: ReadonlyArray<DefaultCategory> = [
  { code: 'savings', name: 'Tiết kiệm', icon: '🐖', targetPercent: 20 },
  { code: 'rent', name: 'Tiền nhà', icon: '🏠', targetPercent: 25 },
  { code: 'daily_food', name: 'Ăn uống hàng ngày', icon: '🍚', targetPercent: 20 },
  { code: 'utilities', name: 'Phí sinh hoạt', icon: '💡', targetPercent: 10 },
  { code: 'snacks', name: 'Ăn vặt & giải trí', icon: '🍡', targetPercent: 10 },
  { code: 'reserve', name: 'Dự phòng', icon: '🚑', targetPercent: 10 },
  { code: 'misc', name: 'Khác', icon: '📦', targetPercent: 5 },
  { code: 'invest_stocks', name: 'Chứng khoán', icon: '📈', targetPercent: 0 },
  { code: 'invest_crypto', name: 'Crypto', icon: '🪙', targetPercent: 0 },
  { code: 'invest_gold', name: 'Vàng', icon: '🟡', targetPercent: 0 },
];

/**
 * Idempotently install the 6 default categories for `userId`.
 * Skips rows that already exist (by `userId+code` or `userId+name`),
 * so it's safe to call from signup, OAuth callback, or a backfill script.
 */
export async function seedDefaultCategories(userId: string): Promise<number> {
  const result = await db.category.createMany({
    data: DEFAULT_CATEGORIES.map((c) => ({
      userId,
      code: c.code,
      name: c.name,
      icon: c.icon,
      targetPercent: c.targetPercent,
    })),
    skipDuplicates: true,
  });
  return result.count;
}
