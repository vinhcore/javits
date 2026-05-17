import type { NextRequest } from 'next/server';
import { verifyAccess } from './jwt';
import { verify as verifyHmac, type HmacHeaders } from './hmac';
import { Errors } from '../http/error';

/**
 * Context được resolve từ request — tách logic auth ra khỏi route handler.
 */

export interface UserContext {
  userId: string;
  email: string;
}

/**
 * Auth cho REST `/v1/*`: JWT từ `Authorization: Bearer ...` hoặc cookie `access_token`.
 */
export async function authenticateUser(req: NextRequest): Promise<UserContext> {
  const authHeader = req.headers.get('authorization');
  let token: string | undefined;

  if (authHeader?.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else {
    token = req.cookies.get('access_token')?.value;
  }

  if (!token) throw Errors.unauthorized('Missing access token');

  try {
    const claims = await verifyAccess(token);
    return { userId: claims.sub, email: claims.email };
  } catch {
    throw Errors.unauthorized('Invalid or expired token');
  }
}

/**
 * Auth cho MCP `/mcp/*`: HMAC + acting-as-user.
 *
 * Bot ký request bằng INTERNAL_API_KEY và đặt `X-User-Id` để chỉ định
 * user nào đang thao tác (vì bot serve nhiều user qua Telegram).
 *
 * IMPORTANT: caller PHẢI pass body đã consume (text), vì verify cần
 * raw body để hash canonical.
 */
export async function authenticateBot(
  req: NextRequest,
  bodyText: string,
): Promise<{ userId: string }> {
  const headers: HmacHeaders = {
    keyId: req.headers.get('x-key-id') ?? '',
    timestamp: req.headers.get('x-timestamp') ?? '',
    signature: req.headers.get('x-signature') ?? '',
  };

  const url = new URL(req.url);
  verifyHmac({ method: req.method, path: url.pathname, body: bodyText, headers });

  const userId = req.headers.get('x-user-id');
  if (!userId) throw Errors.badRequest('Missing X-User-Id header');
  return { userId };
}
