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
    const url = new URL(req.url);
    const yearStr = url.searchParams.get('year');
    const monthStr = url.searchParams.get('month');
    const year = yearStr ? parseInt(yearStr, 10) : undefined;
    const month = monthStr ? parseInt(monthStr, 10) : undefined;

    const summary = await getMonthlyFinancialSummary(
      userId,
      0,
      year && !isNaN(year) ? year : undefined,
      month && !isNaN(month) ? month : undefined
    );
    return ok(summary);
  } catch (error) {
    return fail(error);
  }
}
