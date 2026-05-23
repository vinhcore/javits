import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { buildAuthUrl, signOAuthState } from '@/lib/auth/google';
import { fail, ok } from '@/lib/http/response';
import { randomBytes } from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const userCtx = await authenticateUser(req);
    const nonce = randomBytes(16).toString('hex');
    const state = await signOAuthState({
      userId: userCtx.userId,
      action: 'connect_gmail',
      nonce,
    });
    const authUrl = buildAuthUrl(state, true); // true = request offline access + gmail readonly
    return ok({ authUrl });
  } catch (error) {
    return fail(error);
  }
}
