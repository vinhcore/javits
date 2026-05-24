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
  { code: 'savings', name: 'Tiết kiệm & Tích lũy', icon: '🐖', targetPercent: 15 },
  { code: 'rent', name: 'Tiền nhà', icon: '🏠', targetPercent: 25 },
  { code: 'daily_food', name: 'Ăn uống hàng ngày', icon: '🍚', targetPercent: 20 },
  { code: 'utilities', name: 'Phí sinh hoạt & Di chuyển', icon: '💡', targetPercent: 10 },
  { code: 'snacks', name: 'Ăn vặt & Gặp gỡ', icon: '🍡', targetPercent: 10 },
  { code: 'reserve', name: 'Y tế & Dự phòng', icon: '🚑', targetPercent: 5 },
  { code: 'personal_care', name: 'Chăm sóc cá nhân & Làm đẹp', icon: '💅', targetPercent: 5 },
  { code: 'shopping', name: 'Mua sắm & Quần áo', icon: '🛍️', targetPercent: 5 },
  { code: 'travel', name: 'Giải trí & Du lịch', icon: '✈️', targetPercent: 5 },
  { code: 'misc', name: 'Khác', icon: '📦', targetPercent: 0 },
  { code: 'invest_stocks', name: 'Chứng khoán', icon: '📈', targetPercent: 0 },
  { code: 'invest_crypto', name: 'Crypto', icon: '🪙', targetPercent: 0 },
  { code: 'invest_gold', name: 'Vàng', icon: '🟡', targetPercent: 0 },
];

/**
 * Idempotently install and align default categories for `userId`.
 * Updates existing default categories to match current names/icons,
 * and creates any missing default categories.
 */
export async function seedDefaultCategories(userId: string): Promise<number> {
  // OPTIMIZATION: Fetch existing categories in one query to avoid N round-trips
  const existingCategories = await db.category.findMany({
    where: { userId },
    select: { id: true, code: true, name: true, icon: true },
  });
  const existingByCode = new Map(existingCategories.filter(c => c.code).map(c => [c.code, c]));

  const toCreate: Array<{ userId: string; code: string; name: string; icon: string; targetPercent: number }> = [];
  const toUpdate: Array<{ id: string; name: string; icon: string }> = [];

  for (const c of DEFAULT_CATEGORIES) {
    const existing = existingByCode.get(c.code);
    if (existing) {
      if (existing.name !== c.name || existing.icon !== c.icon) {
        toUpdate.push({ id: existing.id, name: c.name, icon: c.icon });
      }
    } else {
      toCreate.push({
        userId,
        code: c.code,
        name: c.name,
        icon: c.icon,
        targetPercent: c.targetPercent,
      });
    }
  }

  // If nothing to create or update, return early without opening a transaction
  if (toCreate.length === 0 && toUpdate.length === 0) {
    return 0;
  }

  await db.$transaction(async (tx) => {
    if (toCreate.length > 0) {
      await tx.category.createMany({ data: toCreate });
    }
    for (const u of toUpdate) {
      await tx.category.update({
        where: { id: u.id },
        data: { name: u.name, icon: u.icon },
      });
    }
  });

  return toCreate.length;
}
