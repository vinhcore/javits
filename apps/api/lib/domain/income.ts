import { z } from 'zod';
import { db } from '../db';
import { Errors } from '../http/error';

/**
 * Domain layer for Income.
 * - Schemas validate input at all entry points (REST + MCP).
 * - Functions are pure (input -> DB op -> output), throw AppError via Errors.*.
 * - Re-usable domain layer.
 */

export const createIncomeSchema = z.object({
  amount: z.number().positive('Amount must be > 0'),
  currency: z.string().length(3).default('VND'),
  note: z.string().max(500).optional(),
  receivedAt: z.coerce.date().optional(),
  source: z.enum(['WEB', 'BOT', 'IMPORT']).default('WEB'),
});

export type CreateIncomeInput = z.infer<typeof createIncomeSchema>;

export async function createIncome(userId: string, input: CreateIncomeInput) {
  return db.income.create({
    data: {
      userId,
      amount: input.amount,
      currency: input.currency,
      note: input.note,
      receivedAt: input.receivedAt ?? new Date(),
      source: input.source,
    },
  });
}

export const listIncomesSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type ListIncomesInput = z.infer<typeof listIncomesSchema>;

export async function listIncomes(userId: string, input: ListIncomesInput) {
  return db.income.findMany({
    where: {
      userId,
      ...(input.from || input.to ? { receivedAt: { gte: input.from, lte: input.to } } : {}),
    },
    orderBy: { receivedAt: 'desc' },
    take: input.limit,
  });
}

export async function getIncome(userId: string, id: string) {
  const inc = await db.income.findFirst({
    where: { id, userId },
  });
  if (!inc) throw Errors.notFound('Income not found');
  return inc;
}

export const updateIncomeSchema = z.object({
  amount: z.number().positive().optional(),
  note: z.string().max(500).optional().nullable(),
  receivedAt: z.coerce.date().optional(),
});

export type UpdateIncomeInput = z.infer<typeof updateIncomeSchema>;

export async function updateIncome(userId: string, id: string, input: UpdateIncomeInput) {
  // Guard ownership first
  const owned = await db.income.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owned) throw Errors.notFound('Income not found');

  return db.income.update({
    where: { id },
    data: {
      amount: input.amount,
      note: input.note,
      receivedAt: input.receivedAt,
    },
  });
}

export async function deleteIncome(userId: string, id: string): Promise<void> {
  const owned = await db.income.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owned) throw Errors.notFound('Income not found');

  await db.income.delete({ where: { id } });
}
