import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCategories = [
  { id: 'cat-savings', code: 'savings', name: 'Tiết kiệm', icon: '🐖', targetPercent: 20 },
  { id: 'cat-rent', code: 'rent', name: 'Tiền nhà', icon: '🏠', targetPercent: 25 },
  { id: 'cat-daily_food', code: 'daily_food', name: 'Ăn uống hàng ngày', icon: '🍚', targetPercent: 20 },
  { id: 'cat-utilities', code: 'utilities', name: 'Phí sinh hoạt', icon: '💡', targetPercent: 10 },
  { id: 'cat-snacks', code: 'snacks', name: 'Ăn vặt & giải trí', icon: '🍡', targetPercent: 10 },
  { id: 'cat-reserve', code: 'reserve', name: 'Dự phòng', icon: '🚑', targetPercent: 10 },
  { id: 'cat-misc', code: 'misc', name: 'Khác', icon: '📦', targetPercent: 5 },
  { id: 'cat-invest_stocks', code: 'invest_stocks', name: 'Chứng khoán', icon: '📈', targetPercent: 0 },
  { id: 'cat-invest_crypto', code: 'invest_crypto', name: 'Crypto', icon: '🪙', targetPercent: 0 },
  { id: 'cat-invest_gold', code: 'invest_gold', name: 'Vàng', icon: '🟡', targetPercent: 0 },
];

vi.mock('../db', () => ({
  db: {
    category: {
      findUnique: vi.fn(),
      findMany: vi.fn(async () => mockCategories),
      findFirst: vi.fn(),
    },
    expense: { create: vi.fn() },
  },
}));

const generateMock = vi.fn();
vi.mock('../llm', () => ({
  getLLMForUser: vi.fn(async () => ({ generate: generateMock })),
}));

import { db } from '../db';
import { classifyExpense, smartAddExpense, classifyExpenseFromImage, smartAddExpenseFromImage } from './expense';

const findUnique = vi.mocked(db.category.findUnique);
const findFirst = vi.mocked(db.category.findFirst);
const create = vi.mocked(db.expense.create);

beforeEach(() => {
  generateMock.mockReset();
  findUnique.mockReset();
  findFirst.mockReset();
  create.mockReset();
});

describe('classifyExpense', () => {
  it('parses a clean JSON response into the schema', async () => {
    generateMock.mockResolvedValue({
      text: '{"amount": 50000, "currency": "VND", "category_code": "snacks", "note": "trà sữa"}',
    });

    const out = await classifyExpense('u1', '50k trà sữa');
    expect(out.amount).toBe(50000);
    expect(out.category_code).toBe('snacks');
    expect(out.note).toBe('trà sữa');
  });

  it('strips ```json fences before parsing', async () => {
    generateMock.mockResolvedValue({
      text: '```json\n{"amount":3000000,"currency":"VND","category_code":"rent","note":"thuê tháng 5"}\n```',
    });
    const out = await classifyExpense('u1', '3tr thuê nhà tháng 5');
    expect(out.amount).toBe(3_000_000);
    expect(out.category_code).toBe('rent');
  });

  it('throws unprocessable on invalid JSON', async () => {
    generateMock.mockResolvedValue({ text: 'sorry I cannot help' });
    await expect(classifyExpense('u1', 'huh')).rejects.toMatchObject({
      code: 'UNPROCESSABLE',
    });
  });

  it('throws unprocessable on schema mismatch (invalid amount)', async () => {
    generateMock.mockResolvedValue({
      text: '{"amount": -50, "currency": "VND", "category_code": "snacks"}',
    });
    await expect(classifyExpense('u1', 'invalid')).rejects.toMatchObject({
      code: 'UNPROCESSABLE',
    });
  });
});

describe('smartAddExpense', () => {
  it('resolves category_code to user category and saves the expense', async () => {
    generateMock.mockResolvedValue({
      text: '{"amount":50000,"currency":"VND","category_code":"snacks","note":"trà sữa"}',
    });
    findUnique.mockResolvedValue({ id: 'cat-snacks' } as never);
    create.mockResolvedValue({
      id: 'exp-1',
      amount: { toString: () => '50000' },
      currency: 'VND',
      category: { name: 'Ăn vặt & giải trí', code: 'snacks', icon: '🍡' },
      note: 'trà sữa',
      spentAt: new Date('2026-05-09T12:00:00Z'),
    } as never);

    const { expense, classified } = await smartAddExpense('u1', {
      text: '50k trà sữa',
      source: 'BOT',
    });

    expect(findUnique).toHaveBeenCalledWith({
      where: { userId_code: { userId: 'u1', code: 'snacks' } },
      select: { id: true },
    });
    expect(create.mock.calls[0]![0]!.data).toMatchObject({
      userId: 'u1',
      amount: 50000,
      categoryId: 'cat-snacks',
      source: 'BOT',
    });
    expect(classified.category_code).toBe('snacks');
    expect(expense.id).toBe('exp-1');
  });

  it('saves with categoryId=null when LLM picks "misc"', async () => {
    generateMock.mockResolvedValue({
      text: '{"amount":12000,"currency":"VND","category_code":"misc","note":null}',
    });
    create.mockResolvedValue({
      id: 'exp-2',
      amount: { toString: () => '12000' },
      currency: 'VND',
      category: null,
      note: null,
      spentAt: new Date(),
    } as never);

    await smartAddExpense('u1', { text: 'stuff 12k', source: 'BOT' });

    expect(findUnique).not.toHaveBeenCalled();
    expect(create.mock.calls[0]![0]!.data.categoryId).toBe(null);
  });

  it('saves with categoryId=null when user deleted that default category', async () => {
    generateMock.mockResolvedValue({
      text: '{"amount":50000,"currency":"VND","category_code":"snacks","note":null}',
    });
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue({
      id: 'exp-3',
      amount: { toString: () => '50000' },
      currency: 'VND',
      category: null,
      note: null,
      spentAt: new Date(),
    } as never);

    await smartAddExpense('u1', { text: '50k cafe', source: 'BOT' });
    expect(create.mock.calls[0]![0]!.data.categoryId).toBe(null);
  });
});

describe('classifyExpenseFromImage', () => {
  it('parses a clean JSON response into the schema from an image', async () => {
    generateMock.mockResolvedValue({
      text: '{"amount": 75000, "currency": "VND", "category_code": "daily_food", "note": "phở bò"}',
    });

    const out = await classifyExpenseFromImage('u1', {
      image: 'base64image...',
      mimeType: 'image/jpeg',
      caption: 'phở bò ngon',
    });
    expect(out.amount).toBe(75000);
    expect(out.category_code).toBe('daily_food');
    expect(out.note).toBe('phở bò');
    
    // Verify LLM generate was called with image parameter in messages
    expect(generateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'user',
            images: [{ base64: 'base64image...', mimeType: 'image/jpeg' }],
          }),
        ]),
      })
    );
  });
});

describe('smartAddExpenseFromImage', () => {
  it('saves the expense with receiptImage data', async () => {
    generateMock.mockResolvedValue({
      text: '{"amount":55000,"currency":"VND","category_code":"snacks","note":"bánh ngọt"}',
    });
    findUnique.mockResolvedValue({ id: 'cat-snacks' } as never);
    create.mockResolvedValue({
      id: 'exp-image-1',
      amount: { toString: () => '55000' },
      currency: 'VND',
      category: { name: 'Ăn vặt & giải trí', code: 'snacks', icon: '🍡' },
      note: 'bánh ngọt',
      spentAt: new Date(),
    } as never);

    const { expense, classified } = await smartAddExpenseFromImage('u1', {
      image: 'base64data...',
      mimeType: 'image/png',
      caption: 'bánh ngọt 55k',
      source: 'BOT',
    });

    expect(findUnique).toHaveBeenCalledWith({
      where: { userId_code: { userId: 'u1', code: 'snacks' } },
      select: { id: true },
    });
    expect(create.mock.calls[0]![0]!.data).toMatchObject({
      userId: 'u1',
      amount: 55000,
      categoryId: 'cat-snacks',
      source: 'BOT',
      receiptImage: 'base64data...',
    });
    expect(classified.category_code).toBe('snacks');
    expect(expense.id).toBe('exp-image-1');
  });
});
