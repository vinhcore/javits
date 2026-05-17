import type { NextRequest } from 'next/server';
import { verifyTelegramInitData } from '@/lib/auth/telegram';
import { db } from '@/lib/db';
import { issueSession } from '@/lib/domain/auth';
import { Errors } from '@/lib/http/error';
import { ok, fail } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/auth/telegram
 * Auto-login for Mini App using Telegram initData.
 */
export async function POST(req: NextRequest) {
  try {
    const { initData } = await req.json();
    if (!initData) throw Errors.badRequest('Missing initData');

    const { isValid, user: tgUser } = verifyTelegramInitData(initData);
    if (!isValid || !tgUser) {
      console.error('[AUTH_TELEGRAM] Invalid initData or missing user');
      throw Errors.unauthorized('Invalid Telegram session');
    }

    console.log(`[AUTH_TELEGRAM] Verifying user ${tgUser.id} (${tgUser.username || tgUser.first_name})`);

    // Find Javits user linked to this Telegram ID
    // We try by telegramUserId first, then fallback to chatId (since they are often the same in private chats)
    let link = await db.telegramLink.findUnique({
      where: { telegramUserId: BigInt(tgUser.id) },
      include: { user: true },
    });

    if (!link) {
      console.log(`[AUTH_TELEGRAM] No link found by telegramUserId ${tgUser.id}. Trying chatId...`);
      link = await db.telegramLink.findFirst({
        where: { chatId: BigInt(tgUser.id) },
        include: { user: true },
      });
    }

    if (!link) {
      console.warn(`[AUTH_TELEGRAM] No link found for Telegram ID ${tgUser.id}`);
      throw Errors.notFound('Telegram account not linked to any Javits user. Please pair first.');
    }

    console.log(`[AUTH_TELEGRAM] Success! Linked to Javits user: ${link.user.email}`);

    // Issue Javits session
    const session = await issueSession({
      id: link.user.id,
      email: link.user.email,
      name: link.user.name,
    });

    return ok(session);
  } catch (error) {
    return fail(error);
  }
}
