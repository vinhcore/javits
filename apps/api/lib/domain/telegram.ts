import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { db } from '../db';
import { env } from '../env';
import { Errors } from '../http/error';
import { seedDefaultExperts } from './expert';

/**
 * Telegram domain — pair-code issuance + claim flow.
 *
 * Flow:
 *   1. Web (JWT) calls `issuePairCode(userId)` → 32-char hex token, 10 min TTL.
 *   2. Web shows deep link `https://t.me/<bot>?start=<token>`.
 *   3. User taps → Telegram opens bot → bot receives `/start <token>`.
 *   4. Bot (HMAC) calls `claimPairCode({code, chatId, telegramUserId, ...})`.
 *   5. Atomic: mark code used, upsert TelegramLink, return userId.
 */

const PAIR_CODE_TTL_MS = 10 * 60 * 1000;

function generateCode(): string {
  return randomBytes(16).toString('hex');
}

function deeplink(code: string): string {
  return `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=${code}`;
}

export async function issuePairCode(userId: string): Promise<{
  code: string;
  deeplink: string;
  expiresAt: Date;
}> {
  const expiresAt = new Date(Date.now() + PAIR_CODE_TTL_MS);
  const code = generateCode();
  await db.pairCode.create({ data: { code, userId, expiresAt } });
  return { code, deeplink: deeplink(code), expiresAt };
}

export const claimPairCodeSchema = z.object({
  code: z.string().min(8).max(64),
  chatId: z.coerce.number().int(),
  telegramUserId: z.coerce.number().int(),
  username: z.string().optional().nullable(),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  languageCode: z.string().optional().nullable(),
});
export type ClaimPairCodeInput = z.infer<typeof claimPairCodeSchema>;

export async function claimPairCode(input: ClaimPairCodeInput): Promise<{ userId: string }> {
  const now = new Date();
  return db
    .$transaction(async (tx) => {
      const pc = await tx.pairCode.findUnique({ where: { code: input.code } });
      if (!pc) throw Errors.notFound('Invalid or expired pair code');
      if (pc.usedAt) throw Errors.badRequest('Pair code already used');
      if (pc.expiresAt < now) throw Errors.badRequest('Pair code expired');

      // 1. Mark code used
      await tx.pairCode.update({
        where: { code: input.code },
        data: { usedAt: now },
      });

      // 2. If this telegram account is already linked to ANYONE else, 
      // we must unlink it first to avoid unique constraint violations (P2002).
      await tx.telegramLink.deleteMany({
        where: {
          OR: [
            { telegramUserId: BigInt(input.telegramUserId) },
            { chatId: BigInt(input.chatId) }
          ],
          NOT: { userId: pc.userId }
        }
      });

      // 3. Upsert the link for the current user
      await tx.telegramLink.upsert({
        where: { userId: pc.userId },
        create: {
          userId: pc.userId,
          telegramUserId: BigInt(input.telegramUserId),
          chatId: BigInt(input.chatId),
          username: input.username ?? null,
          firstName: input.firstName ?? null,
          lastName: input.lastName ?? null,
          languageCode: input.languageCode ?? null,
        },
        update: {
          telegramUserId: BigInt(input.telegramUserId),
          chatId: BigInt(input.chatId),
          username: input.username ?? null,
          firstName: input.firstName ?? null,
          lastName: input.lastName ?? null,
          languageCode: input.languageCode ?? null,
          linkedAt: now,
        },
      });

      return { userId: pc.userId };
    })
    .then(async (result) => {
      // Idempotent backfill — covers users created before the seed-on-signup
      // hook existed. Runs outside the transaction (cheap NOOP if already seeded).
      await seedDefaultExperts(result.userId);
      return result;
    });
}

export async function getTelegramStatus(userId: string): Promise<{
  connected: boolean;
  username: string | null;
  firstName: string | null;
  linkedAt: string | null;
}> {
  const link = await db.telegramLink.findUnique({ where: { userId } });
  if (!link) {
    return { connected: false, username: null, firstName: null, linkedAt: null };
  }
  return {
    connected: true,
    username: link.username,
    firstName: link.firstName,
    linkedAt: link.linkedAt.toISOString(),
  };
}

export async function unlinkTelegram(userId: string): Promise<void> {
  await db.telegramLink.deleteMany({ where: { userId } });
}

export async function sendTelegramMessage(userId: string, text: string, replyMarkup?: any): Promise<boolean> {
  const link = await db.telegramLink.findUnique({ where: { userId } });
  if (!link) return false;
  
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const body: any = {
    chat_id: Number(link.chatId),
    text,
    parse_mode: 'Markdown',
    disable_web_page_preview: true,
    link_preview_options: {
      is_disabled: true,
    },
  };
  
  if (replyMarkup) {
    body.reply_markup = replyMarkup;
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.error('Failed to send telegram message', await res.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error('Failed to send telegram message exception', error);
    return false;
  }
}
