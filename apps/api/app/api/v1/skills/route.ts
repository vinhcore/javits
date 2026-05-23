import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { ok, fail } from '@/lib/http/response';
import { getSkillsForUser, createSkill, seedDefaultSkills } from '@/lib/domain/skill';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    let skills = await getSkillsForUser(userId);
    
    if (skills.length === 0) {
      await seedDefaultSkills(userId);
      skills = await getSkillsForUser(userId);
    }
    
    return ok(skills);
  } catch (error) {
    console.error('[SKILLS_GET]', error);
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = await req.json();
    
    const skill = await createSkill(userId, body);
    return ok(skill);
  } catch (error) {
    console.error('[SKILLS_POST]', error);
    return fail(error);
  }
}
