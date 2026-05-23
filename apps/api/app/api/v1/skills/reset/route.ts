import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { ok, fail } from '@/lib/http/response';
import { db } from '@/lib/db';
import { seedDefaultSkills, getSkillsForUser } from '@/lib/domain/skill';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);

    await db.$transaction(async (tx) => {
      // Delete all tasks, subskills, and notes for the user
      await tx.skillTask.deleteMany({
        where: {
          subSkill: {
            skillNote: {
              userId,
            },
          },
        },
      });

      await tx.subSkill.deleteMany({
        where: {
          skillNote: {
            userId,
          },
        },
      });

      await tx.skillNote.deleteMany({
        where: {
          userId,
        },
      });
    });

    // Seed defaults
    await seedDefaultSkills(userId);
    
    // Return the new seeded skills
    const skills = await getSkillsForUser(userId);
    return ok(skills);
  } catch (error) {
    console.error('[SKILLS_RESET]', error);
    return fail(error);
  }
}
