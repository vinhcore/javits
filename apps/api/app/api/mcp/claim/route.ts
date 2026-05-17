import type { NextRequest } from 'next/server';
import { verify as verifyHmac, type HmacHeaders } from '@/lib/auth/hmac';
import { claimPairCode, claimPairCodeSchema } from '@/lib/domain/telegram';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/mcp/claim
 *
 * Bot-only endpoint to redeem a pair code → bind a Telegram chat to a user.
 * HMAC auth, NO `X-User-Id` (the whole point of this call is to learn the user).
 *
 * Body: { code, chatId, telegramUserId, username?, firstName?, lastName?, languageCode? }
 * Returns: { userId }
 */
export async function POST(req: NextRequest) {
  try {
    const bodyText = await req.text();
    const headers: HmacHeaders = {
      keyId: req.headers.get('x-key-id') ?? '',
      timestamp: req.headers.get('x-timestamp') ?? '',
      signature: req.headers.get('x-signature') ?? '',
    };
    const url = new URL(req.url);
    verifyHmac({ method: req.method, path: url.pathname, body: bodyText, headers });

    const json = bodyText.length > 0 ? JSON.parse(bodyText) : {};
    const input = claimPairCodeSchema.parse(json);
    const result = await claimPairCode(input);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
