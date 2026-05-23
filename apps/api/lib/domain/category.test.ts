import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('../db', () => {
  const mockCategory = {
    findUnique: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  };
  return {
    db: {
      category: mockCategory,
      $transaction: vi.fn((cb) => cb({ category: mockCategory })),
    },
  };
});

import { db } from '../db';
import { DEFAULT_CATEGORIES, seedDefaultCategories } from './category';

const mockCategory = db.category as unknown as {
  findUnique: any;
  update: any;
  create: any;
};

describe('DEFAULT_CATEGORIES', () => {
  it('contains exactly the 13 codes', () => {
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
        'personal_care',
        'shopping',
        'travel',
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
  beforeEach(() => {
    mockCategory.findUnique.mockReset();
    mockCategory.update.mockReset();
    mockCategory.create.mockReset();
  });

  it('inserts missing categories and updates outdated ones', async () => {
    // Mock that savings exists but needs name update, rent exists and is correct, others don't exist
    mockCategory.findUnique.mockImplementation(async ({ where }: { where: any }) => {
      const { code } = where.userId_code;
      if (code === 'savings') {
        return { id: 'savings-id', code: 'savings', name: 'Tiết kiệm', icon: '🐖' };
      }
      if (code === 'rent') {
        return { id: 'rent-id', code: 'rent', name: 'Tiền nhà', icon: '🏠' };
      }
      return null;
    });

    const count = await seedDefaultCategories('user-123');

    // Out of 13, savings was updated, rent was skipped, and 11 were created
    expect(count).toBe(11);
    expect(mockCategory.update).toHaveBeenCalledTimes(1);
    expect(mockCategory.update).toHaveBeenCalledWith({
      where: { id: 'savings-id' },
      data: { name: 'Tiết kiệm & Tích lũy', icon: '🐖' },
    });
    expect(mockCategory.create).toHaveBeenCalledTimes(11);
  });

  it('returns 0 when all defaults already exist and are up to date', async () => {
    mockCategory.findUnique.mockImplementation(async ({ where }: { where: any }) => {
      const { code } = where.userId_code;
      const def = DEFAULT_CATEGORIES.find((c) => c.code === code)!;
      return { id: `${code}-id`, ...def };
    });

    const count = await seedDefaultCategories('user-123');
    expect(count).toBe(0);
    expect(mockCategory.update).not.toHaveBeenCalled();
    expect(mockCategory.create).not.toHaveBeenCalled();
  });
});
