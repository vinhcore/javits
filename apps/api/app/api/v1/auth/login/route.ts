import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { verifyPassword } from '@/lib/auth/password';
import { issueSession } from '@/lib/domain/auth';
import { Errors } from '@/lib/http/error';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());

    const user = await db.user.findUnique({ where: { email: body.email } });

    // If the account exists but has no passwordHash, it's a Google-only account.
    // Surface a specific message so the UI can prompt "Sign in with Google".
    if (user && !user.passwordHash) {
      throw Errors.unauthorized('Use Google to sign in to this account');
    }

    // Constant-ish time: still hash on miss (avoid user-enum timing leak).
    const passwordOk = user?.passwordHash
      ? await verifyPassword(body.password, user.passwordHash)
      : await verifyPassword(body.password, '$argon2id$v=19$m=19456,t=2,p=1$dummy$dummy');

    if (!user || !passwordOk) throw Errors.unauthorized('Invalid credentials');

    const session = await issueSession({ id: user.id, email: user.email, name: user.name });
    return ok(session);
  } catch (error) {
    return fail(error);
  }
}
