import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { getMonthlyFinancialSummary } from '@/lib/domain/money';
import { ok, fail } from '@/lib/http/response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/money/summary
 * Trả về báo cáo tài chính tháng hiện tại (tổng chi, chi tiết theo category vs budget).
 */
export async function GET(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const summary = await getMonthlyFinancialSummary(userId);
    return ok(summary);
  } catch (error) {
    return fail(error);
  }
}
