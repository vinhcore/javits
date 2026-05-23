import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { hashPassword } from '@/lib/auth/password';
import { issueSession } from '@/lib/domain/auth';
import { seedDefaultCategories } from '@/lib/domain/category';
import { seedDefaultExperts } from '@/lib/domain/expert';
import { seedDefaultSkills } from '@/lib/domain/skill';
import { Errors } from '@/lib/http/error';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().email().max(255).toLowerCase(),
  password: z.string().min(8).max(128),
  name: z.string().trim().max(100).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());

    const existing = await db.user.findUnique({ where: { email: body.email } });
    if (existing) throw Errors.conflict('Email already registered');

    const user = await db.user.create({
      data: {
        email: body.email,
        passwordHash: await hashPassword(body.password),
        name: body.name,
      },
      select: { id: true, email: true, name: true },
    });

    await seedDefaultCategories(user.id);
    await seedDefaultExperts(user.id);
    await seedDefaultSkills(user.id);

    const session = await issueSession(user);
    return ok(session, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
