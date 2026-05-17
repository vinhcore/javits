import { db } from '@/lib/db';
import { fail, ok } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Health probe — verify DB connectivity. Dùng cho:
 *  - Docker HEALTHCHECK
 *  - Caddy / load balancer readiness
 */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return ok({
      status: 'healthy',
      db: 'up',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return fail(error);
  }
}
