import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { getTelegramStatus, unlinkTelegram } from '@/lib/domain/telegram';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET    /api/v1/telegram/status — { connected, username, firstName, linkedAt }
 * DELETE /api/v1/telegram/status — unlink current user's Telegram
 * Auth: JWT (web client).
 */
export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const status = await getTelegramStatus(userId);
    return ok(status);
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    await unlinkTelegram(userId);
    return ok({ unlinked: true });
  } catch (error) {
    return fail(error);
  }
}
