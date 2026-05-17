import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { fail, ok } from '@/lib/http/response';
import {
  deleteLlmConfig,
  getLlmConfig,
  upsertLlmConfig,
  upsertLlmConfigSchema,
} from '@/lib/domain/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const config = await getLlmConfig(userId);
    return ok({ config });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const input = upsertLlmConfigSchema.parse(await req.json());
    const config = await upsertLlmConfig(userId, input);
    return ok({ config });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    await deleteLlmConfig(userId);
    return ok({ deleted: true });
  } catch (error) {
    return fail(error);
  }
}
