import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('../db', () => ({
  db: {
    category: {
      createMany: vi.fn(),
    },
  },
}));

import { db } from '../db';
import { DEFAULT_CATEGORIES, seedDefaultCategories } from './category';

const createMany = vi.mocked(db.category.createMany);

describe('DEFAULT_CATEGORIES', () => {
  it('contains exactly the 10 codes from docs/expense-categories.md §6', () => {
    const codes = DEFAULT_CATEGORIES.map((c) => c.code).sort();
    expect(codes).toEqual(
      [
        'daily_food',
        'misc',
        'rent',
        'reserve',
        'savings',
        'snacks',
        'utilities',
        'invest_stocks',
        'invest_crypto',
        'invest_gold',
      ].sort(),
    );
  });

  it('targetPercent values sum to 100%', () => {
    const total = DEFAULT_CATEGORIES.reduce((s, c) => s + c.targetPercent, 0);
    expect(total).toBe(100);
  });

  it('every entry has a non-empty name and emoji icon', () => {
    for (const c of DEFAULT_CATEGORIES) {
      expect(c.name.length).toBeGreaterThan(0);
      expect(c.icon.length).toBeGreaterThan(0);
    }
  });
});

describe('seedDefaultCategories', () => {
  beforeEach(() => createMany.mockReset());

  it('inserts all 10 defaults scoped to userId, with skipDuplicates', async () => {
    createMany.mockResolvedValue({ count: 10 });

    const count = await seedDefaultCategories('user-123');

    expect(count).toBe(10);
    expect(createMany).toHaveBeenCalledTimes(1);
    const arg = createMany.mock.calls[0]![0]!;
    expect(arg.skipDuplicates).toBe(true);
    expect(arg.data).toHaveLength(10);
    for (const row of arg.data as Array<{ userId: string; code: string }>) {
      expect(row.userId).toBe('user-123');
      expect(row.code).toMatch(/^[a-z_]+$/);
    }
  });

  it('returns 0 when all defaults already exist (idempotent re-call)', async () => {
    createMany.mockResolvedValue({ count: 0 });
    const count = await seedDefaultCategories('user-123');
    expect(count).toBe(0);
  });
});
