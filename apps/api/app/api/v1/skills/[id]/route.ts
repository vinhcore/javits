import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { ok, fail } from '@/lib/http/response';
import { updateSkill, deleteSkill } from '@/lib/domain/skill';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = params;
    const body = await req.json();

    const updated = await updateSkill(userId, id, body);
    return ok(updated);
  } catch (error) {
    console.error('[SKILLS_PATCH]', error);
    return fail(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = await authenticateUser(req);
    const { id } = params;

    await deleteSkill(userId, id);
    return ok({ success: true });
  } catch (error) {
    console.error('[SKILLS_DELETE]', error);
    return fail(error);
  }
}
