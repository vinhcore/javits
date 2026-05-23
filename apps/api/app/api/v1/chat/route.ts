import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { chatWithExpert } from '@/lib/domain/chat';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string(),
  })).optional(),
  expertType: z.enum(['MONEY', 'GOAL_HABIT', 'PM', 'CONCIERGE']).optional(),
});

/**
 * POST /api/v1/chat { message, history?, expertType? }
 * Giao tiếp với Multi-agent system. Bot gọi endpoint này khi nhận tin nhắn văn bản.
 */
export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const body = schema.parse(await req.json());

    const result = await chatWithExpert(
      userId, 
      body.message, 
      'WEB', 
      body.history, 
      body.expertType
    );

    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
