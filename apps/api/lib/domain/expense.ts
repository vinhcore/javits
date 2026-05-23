import { z } from 'zod';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { db } from '../db';
import { Errors } from '../http/error';
import { getLLMForUser } from '../llm';
import { DEFAULT_CATEGORIES } from './category';

/**
 * Domain layer cho Expense.
 * - Schemas validate input ở mọi entry point (REST + MCP).
 * - Functions là pure (input → DB op → output), throw `AppError` qua `Errors.*`.
 * - KHÔNG import Next.js / NextRequest / Response — domain phải re-usable.
 */

export const createExpenseSchema = z.object({
  amount: z.number().positive('Amount must be > 0'),
  currency: z.string().length(3).default('VND'),
  category: z.string().trim().min(1).max(64).optional(),
  note: z.string().max(500).optional(),
  spentAt: z.coerce.date().optional(),
  source: z.enum(['WEB', 'BOT', 'IMPORT']).default('WEB'),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export async function createExpense(userId: string, input: CreateExpenseInput) {
  let categoryId: string | undefined;

  if (input.category) {
    const cat = await db.category.upsert({
      where: { userId_name: { userId, name: input.category } },
      create: { userId, name: input.category },
      update: {},
      select: { id: true },
    });
    categoryId = cat.id;
  }

  return db.expense.create({
    data: {
      userId,
      amount: input.amount,
      currency: input.currency,
      categoryId,
      note: input.note,
      spentAt: input.spentAt ?? new Date(),
      source: input.source,
    },
    include: { category: true },
  });
}

export const listExpensesSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(50),
});

export type ListExpensesInput = z.infer<typeof listExpensesSchema>;

export async function listExpenses(userId: string, input: ListExpensesInput) {
  return db.expense.findMany({
    where: {
      userId,
      ...(input.from || input.to ? { spentAt: { gte: input.from, lte: input.to } } : {}),
    },
    include: { category: true },
    orderBy: { spentAt: 'desc' },
    take: input.limit,
  });
}

export async function getExpense(userId: string, id: string) {
  const exp = await db.expense.findFirst({
    where: { id, userId },
    include: { category: true },
  });
  if (!exp) throw Errors.notFound('Expense not found');
  return exp;
}

// =====================================================================
// Update & Delete
// =====================================================================

export const updateExpenseSchema = z.object({
  amount: z.number().positive().optional(),
  category: z.string().trim().min(1).max(64).optional().nullable(),
  note: z.string().max(500).optional().nullable(),
  spentAt: z.coerce.date().optional(),
});
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;

export async function updateExpense(userId: string, id: string, input: UpdateExpenseInput) {
  // Guard ownership first
  const owned = await db.expense.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owned) throw Errors.notFound('Expense not found');

  let categoryId: string | null | undefined = undefined; // undefined = don't change
  if (input.category !== undefined) {
    if (input.category === null || input.category === '') {
      categoryId = null;
    } else {
      const cat = await db.category.upsert({
        where: { userId_name: { userId, name: input.category } },
        create: { userId, name: input.category },
        update: {},
        select: { id: true },
      });
      categoryId = cat.id;
    }
  }

  return db.expense.update({
    where: { id },
    data: {
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(categoryId !== undefined ? { categoryId } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
      ...(input.spentAt !== undefined ? { spentAt: input.spentAt } : {}),
    },
    include: { category: true },
  });
}

export async function deleteExpense(userId: string, id: string): Promise<void> {
  const owned = await db.expense.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owned) throw Errors.notFound('Expense not found');
  await db.expense.delete({ where: { id } });
}

// =====================================================================
// NLP: free-text → structured expense (BYOK LLM, see lib/domain/settings)
// =====================================================================

// Closed list mirrors DEFAULT_CATEGORIES + 'misc' fallback.
// Hardcoded as a tuple literal so Zod can infer the union type; sanity-
// checked at module load against DEFAULT_CATEGORIES to prevent drift.
const CATEGORY_CODES = [
  'savings',
  'rent',
  'daily_food',
  'utilities',
  'snacks',
  'reserve',
  'misc',
  'invest_stocks',
  'invest_crypto',
  'invest_gold',
  'personal_care',
  'shopping',
  'travel',
] as const;
export type ExpenseCategoryCode = (typeof CATEGORY_CODES)[number];

if (DEFAULT_CATEGORIES.some((c) => !(CATEGORY_CODES as readonly string[]).includes(c.code))) {
  throw new Error('CATEGORY_CODES drifted from DEFAULT_CATEGORIES');
}

export const classifiedExpenseSchema = z.object({
  amount: z.number().positive(),
  currency: z.string().length(3).default('VND'),
  category_code: z.string(),
  note: z.string().max(500).nullable().optional(),
});
export type ClassifiedExpense = z.infer<typeof classifiedExpenseSchema>;

export const smartAddExpenseSchema = z.object({
  text: z.string().trim().min(1).max(500),
  source: z.enum(['WEB', 'BOT', 'IMPORT']).default('BOT'),
});
export type SmartAddExpenseInput = z.infer<typeof smartAddExpenseSchema>;

export async function buildSystemPrompt(userId: string): Promise<string> {
  const categories = await db.category.findMany({
    where: { userId },
  });

  const categoryOptions = categories.map((c) => {
    let guide = '';
    if (c.code === 'savings') guide = 'tiết kiệm tích luỹ, gửi tiết kiệm ngân hàng, nạp heo đất';
    else if (c.code === 'rent') guide = 'tiền thuê nhà, phí chung cư, lãi vay nhà';
    else if (c.code === 'daily_food') guide = '3 bữa cơ bản — cơm, phở, bún, mì, cháo, đi chợ, lunch, dinner';
    else if (c.code === 'utilities') guide = 'điện, nước, internet, gas, xăng, grab, taxi, cước, netflix, spotify';
    else if (c.code === 'snacks') guide = 'trà sữa, cafe, bia, nhậu, karaoke, phim, game, bánh kẹo';
    else if (c.code === 'reserve') guide = 'đám cưới, mừng cưới, đi viện, thuốc, sửa xe, quà, du lịch, vé máy bay';
    else if (c.code === 'invest_stocks') guide = 'đầu tư chứng khoán, mua cổ phiếu, trading, chứng chỉ quỹ, etf, tài khoản VPS';
    else if (c.code === 'invest_crypto') guide = 'đầu tư crypto, mua bitcoin, btc, eth, usdt, tiền ảo, nạp binance';
    else if (c.code === 'invest_gold') guide = 'mua vàng, đầu tư vàng, vàng nhẫn, chỉ vàng SJC, tiệm vàng';

    const key = c.code || c.name;
    return `- ${key}: ${c.name} ${guide ? `(${guide})` : '(Hạng mục tùy chỉnh tự tạo của người dùng)'}`;
  });

  // Đảm bảo có 'misc' làm fallback
  if (!categories.some((c) => c.code === 'misc')) {
    categoryOptions.push(`- misc: Khác (KHI VÀ CHỈ KHI không khớp nhóm nào ở trên)`);
  }

  const categoryUnion = categories
    .map((c) => `"${c.code || c.name}"`)
    .concat(['"misc"'])
    .join('|');

  return [
    'Bạn là bộ phân loại chi tiêu cho người dùng Việt Nam.',
    'Đầu vào: 1 tin nhắn ngắn mô tả 1 khoản chi.',
    'Đầu ra: JSON đúng schema, KHÔNG kèm văn bản ngoài JSON.',
    'Schema:',
    '{ "amount": number (VND, > 0),',
    '  "currency": "VND",',
    `  "category_code": ${categoryUnion},`,
    '  "note": string | null }',
    '',
    'Hướng dẫn category_code:',
    ...categoryOptions,
    '',
    'Quy tắc số tiền:',
    '- "k" = nghìn: 50k = 50000.',
    '- "tr" / "triệu" / "m" = triệu: 3tr = 3000000, 1.5m = 1500000.',
    '- Không có đơn vị → giả định VND.',
    '',
    'Note: tóm tắt ngắn gọn nội dung user mô tả (vd "trà sữa với A"); null nếu không có gì đáng ghi.',
  ].join('\n');
}

const FENCE_RE = /^```(?:json)?\s*|\s*```$/g;

function stripFence(s: string): string {
  return s.replace(FENCE_RE, '').trim();
}

/**
 * Send free text to the user's configured LLM and parse the structured
 * `{amount, category_code, note}` shape. Throws `unprocessable` if the LLM
 * output cannot be parsed — caller should ask the user to try again.
 */
export async function classifyExpense(userId: string, text: string): Promise<ClassifiedExpense> {
  const llm = await getLLMForUser(userId);
  const systemPrompt = await buildSystemPrompt(userId);
  const out = await llm.generate({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: text },
    ],
    temperature: 0,
    maxTokens: 256,
    jsonMode: true,
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripFence(out.text));
  } catch {
    throw Errors.unprocessable('LLM did not return valid JSON', { raw: out.text });
  }

  const result = classifiedExpenseSchema.safeParse(parsed);
  if (!result.success) {
    throw Errors.unprocessable('LLM output failed schema validation', {
      issues: result.error.issues,
      raw: parsed,
    });
  }
  return result.data;
}

/**
 * One-shot: free text → classify via LLM → resolve `category_code` to the
 * user's `Category` row → save expense. Returns the created expense joined
 * with its category, plus the classifier output for UI feedback.
 *
 * If the user has no category with the resolved code (e.g. they deleted a
 * default), the expense is saved with `categoryId = null` rather than
 * failing — preserving the user's data over schema strictness.
 */
export async function smartAddExpense(userId: string, input: SmartAddExpenseInput) {
  const classified = await classifyExpense(userId, input.text);

  let categoryId: string | null = null;
  if (classified.category_code && classified.category_code !== 'misc') {
    let cat = await db.category.findUnique({
      where: { userId_code: { userId, code: classified.category_code } },
      select: { id: true },
    });
    if (!cat) {
      cat = await db.category.findFirst({
        where: {
          userId,
          name: {
            equals: classified.category_code,
            mode: 'insensitive',
          },
        },
        select: { id: true },
      });
    }
    categoryId = cat?.id ?? null;
  }

  const expense = await db.expense.create({
    data: {
      userId,
      amount: classified.amount,
      currency: classified.currency,
      categoryId,
      note: classified.note ?? null,
      spentAt: new Date(),
      source: input.source,
    },
    include: { category: true },
  });

  return { expense, classified };
}

export const smartAddImageExpenseSchema = z.object({
  image: z.string(), // base64 string
  mimeType: z.string().default('image/jpeg'),
  caption: z.string().trim().max(500).optional(),
  source: z.enum(['WEB', 'BOT', 'IMPORT']).default('BOT'),
});
export type SmartAddImageExpenseInput = z.infer<typeof smartAddImageExpenseSchema>;

export async function classifyExpenseFromImage(
  userId: string,
  input: { image: string; mimeType: string; caption?: string }
): Promise<ClassifiedExpense> {
  const llm = await getLLMForUser(userId);
  const systemPrompt = await buildSystemPrompt(userId);
  
  const userPrompt = input.caption 
    ? `Dưới đây là hình ảnh chi tiêu kèm theo ghi chú/giá tiền của người dùng: "${input.caption}". Hãy phân tích hình ảnh và ghi chú để trích xuất khoản chi tiêu.`
    : `Dưới đây là hình ảnh chi tiêu (hóa đơn hoặc ảnh chụp vật phẩm/dịch vụ). Hãy phân tích hình ảnh để trích xuất khoản chi tiêu.`;

  const out = await llm.generate({
    messages: [
      { role: 'system', content: systemPrompt },
      { 
        role: 'user', 
        content: userPrompt,
        images: [{ base64: input.image, mimeType: input.mimeType }]
      },
    ],
    temperature: 0,
    maxTokens: 256,
    jsonMode: true,
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripFence(out.text));
  } catch {
    throw Errors.unprocessable('LLM did not return valid JSON', { raw: out.text });
  }

  const result = classifiedExpenseSchema.safeParse(parsed);
  if (!result.success) {
    throw Errors.unprocessable('LLM output failed schema validation', {
      issues: result.error.issues,
      raw: parsed,
    });
  }
  return result.data;
}

export async function smartAddExpenseFromImage(userId: string, input: SmartAddImageExpenseInput) {
  const classified = await classifyExpenseFromImage(userId, {
    image: input.image,
    mimeType: input.mimeType,
    caption: input.caption,
  });

  let categoryId: string | null = null;
  if (classified.category_code && classified.category_code !== 'misc') {
    let cat = await db.category.findUnique({
      where: { userId_code: { userId, code: classified.category_code } },
      select: { id: true },
    });
    if (!cat) {
      cat = await db.category.findFirst({
        where: {
          userId,
          name: {
            equals: classified.category_code,
            mode: 'insensitive',
          },
        },
        select: { id: true },
      });
    }
    categoryId = cat?.id ?? null;
  }

  const expense = await db.expense.create({
    data: {
      userId,
      amount: classified.amount,
      currency: classified.currency,
      categoryId,
      note: classified.note ?? null,
      spentAt: new Date(),
      source: input.source,
      receiptImage: input.image,
    },
    include: { category: true },
  });

  return { expense, classified };
}

export function generateObsidianMarkdown(expense: any): string {
  const amountStr = Number(expense.amount).toLocaleString('vi-VN');
  const spentDate = new Date(expense.spentAt);
  const timeStr = format(spentDate, 'HH:mm:ss, EEEE, dd/MM/yyyy', { locale: vi });
  
  const categoryCode = expense.category?.code || 'misc';
  const categoryName = expense.category?.name || 'Chưa phân loại';
  const categoryIcon = expense.category?.icon || '📦';
  const noteText = expense.note || 'Không có ghi chú';
  
  const tags = [
    `expense/${categoryCode}`,
    `source/${expense.source.toLowerCase()}`
  ];

  return `---
type: expense
amount: ${Number(expense.amount)}
currency: ${expense.currency}
category: ${categoryCode}
spentAt: ${spentDate.toISOString()}
tags:
${tags.map((t) => `  - ${t}`).join('\n')}
---

# 💸 Chi tiêu: ${amountStr} ${expense.currency} (${noteText})

> [!info] Chi tiết giao dịch
> - **Số tiền:** ==${amountStr} ${expense.currency}==
> - **Hạng mục:** ${categoryIcon} ${categoryName} (\`${categoryCode}\`)
> - **Thời gian:** ${timeStr}
> - **Ghi chú:** ${noteText}
> - **Nguồn:** ${expense.source === 'BOT' ? 'BOT 🤖' : 'WEB 💻'}

%% 
Mã giao dịch: \`${expense.id}\`
%%
`;
}
