import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { Errors } from '@/lib/http/error';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const updateConnectionSchema = z.object({
  enableNotifications: z.boolean().optional(),
  gmailSummaryTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Time must be in HH:mm format')
    .nullable()
    .optional(),
});

export async function GET(req: NextRequest) {
  try {
    const userCtx = await authenticateUser(req);

    const conn = await db.googleConnection.findUnique({
      where: { userId: userCtx.userId },
      select: {
        email: true,
        enableNotifications: true,
        gmailSummaryTime: true,
        updatedAt: true,
      },
    });

    return ok({ connection: conn });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const userCtx = await authenticateUser(req);
    const json = await req.json();
    const input = updateConnectionSchema.parse(json);

    const conn = await db.googleConnection.findUnique({
      where: { userId: userCtx.userId },
    });
    if (!conn) {
      throw Errors.notFound('Google connection not found');
    }

    const updated = await db.googleConnection.update({
      where: { userId: userCtx.userId },
      data: {
        enableNotifications:
          input.enableNotifications !== undefined
            ? input.enableNotifications
            : conn.enableNotifications,
        gmailSummaryTime:
          input.gmailSummaryTime !== undefined
            ? input.gmailSummaryTime
            : conn.gmailSummaryTime,
      },
      select: {
        email: true,
        enableNotifications: true,
        gmailSummaryTime: true,
        updatedAt: true,
      },
    });

    return ok({ connection: updated });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const userCtx = await authenticateUser(req);

    await db.googleConnection.deleteMany({
      where: { userId: userCtx.userId },
    });

    return ok({ message: 'Google connection disconnected successfully' });
  } catch (error) {
    return fail(error);
  }
}
