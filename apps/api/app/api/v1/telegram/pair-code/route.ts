import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { issuePairCode } from '@/lib/domain/telegram';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/telegram/pair-code
 * Auth: JWT (web client).
 * Returns: { code, deeplink, expiresAt }
 */
export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const result = await issuePairCode(userId);
    return ok({ ...result, expiresAt: result.expiresAt.toISOString() });
  } catch (error) {
    return fail(error);
  }
}
