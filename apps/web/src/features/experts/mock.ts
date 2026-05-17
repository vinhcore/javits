/**
 * Mock data for the 4 built-in experts (phòng ban) — UI scaffolding only.
 * Shape mirrors the planned API contract (see ROADMAP Phase 1 S0):
 *   GET /api/v1/experts → ExpertProfile[]
 * When the backend lands, swap this file for a TanStack Query against the
 * real endpoint; component code shouldn't change.
 */

export type ExpertType = 'money' | 'goal-habit' | 'pm' | 'concierge';

export interface ExpertProfile {
  type: ExpertType;
  name: string;
  domain: string;
  voiceTagline: string;
  sampleQuote: string;
  accent: 'vermilion' | 'moss' | 'ochre' | 'indigo';
  monogram: string;
  routeSection: string;
}

export const EXPERTS: ReadonlyArray<ExpertProfile> = [
  {
    type: 'money',
    name: 'Money',
    domain: 'Cashflow · ngân sách · phân bổ',
    voiceTagline: 'CFO trẻ — cẩn trọng, kỷ luật, không phán xét.',
    sampleQuote: "Tháng này 'ăn ngoài' vượt 30% so với trung bình. Cap còn 3tr nhé?",
    accent: 'vermilion',
    monogram: 'mn',
    routeSection: 'i',
  },
  {
    type: 'goal-habit',
    name: 'Goal & Habit',
    domain: 'Mục tiêu lớn → habit lặp lại · streak',
    voiceTagline: 'Truyền cảm hứng — celebrate streak, không guilt-trip.',
    sampleQuote: '3 ngày liên tiếp dậy 6h tập, đỉnh! Tuần này streak 12 ngày.',
    accent: 'moss',
    monogram: 'gh',
    routeSection: 'ii',
  },
  {
    type: 'pm',
    name: 'Project PM',
    domain: 'Dự án có deadline · cắt scope · ship',
    voiceTagline: 'Founder mindset — thúc đẩy, dám cắt feature.',
    sampleQuote: 'Webapp X chậm 5 ngày so với plan — cắt feature Y để kịp launch không?',
    accent: 'ochre',
    monogram: 'pm',
    routeSection: 'iii',
  },
  {
    type: 'concierge',
    name: 'Concierge',
    domain: 'Tổng hợp cross-domain · proactive ping',
    voiceTagline: 'Thân mật như bạn cùng nhà — mở lời mỗi sáng tối.',
    sampleQuote:
      'Sáng nhé! Hôm qua chi 320k, học tiếng Anh +1 streak (12 ngày). Hôm nay tập trung gì?',
    accent: 'indigo',
    monogram: 'cg',
    routeSection: 'iv',
  },
] as const;

export function getExpert(type: ExpertType): ExpertProfile | undefined {
  return EXPERTS.find((e) => e.type === type);
}

/** Mock report numbers for Money detail page. Swap with /api/v1/reports/money. */
export const MOCK_MONEY_REPORT = {
  spentToday: 245_000,
  spentThisWeek: 1_870_000,
  spentThisMonth: 6_420_000,
  monthlyTarget: 12_000_000,
  topCategory: { name: 'Ăn ngoài', spent: 2_410_000, share: 38 },
} as const;

/** Mock budget bars for Money detail page. Swap with /api/v1/budgets. */
export interface BudgetRow {
  category: string;
  spent: number;
  limit: number;
}

export const MOCK_MONEY_BUDGETS: ReadonlyArray<BudgetRow> = [
  { category: 'Ăn uống', spent: 2_410_000, limit: 3_000_000 },
  { category: 'Đi lại', spent: 620_000, limit: 1_000_000 },
  { category: 'Tích lũy', spent: 2_000_000, limit: 3_000_000 },
  { category: 'Giải trí', spent: 980_000, limit: 800_000 },
] as const;

/** Mock habits for Goal-Habit page. Swap with /api/v1/habits + /api/v1/goals (PLANNED Phase 2). */
export interface HabitRow {
  name: string;
  cadence: string;
  streakDays: number;
  bestDays: number;
  lastCheckin: string;
}

export const MOCK_HABITS: ReadonlyArray<HabitRow> = [
  { name: 'Dậy 6h tập', cadence: 'daily', streakDays: 12, bestDays: 21, lastCheckin: 'today' },
  {
    name: 'Học tiếng Anh 30p',
    cadence: 'daily',
    streakDays: 8,
    bestDays: 14,
    lastCheckin: 'today',
  },
  {
    name: 'Viết journal tối',
    cadence: 'daily',
    streakDays: 3,
    bestDays: 28,
    lastCheckin: 'yesterday',
  },
  { name: 'Gym', cadence: '3×/week', streakDays: 4, bestDays: 9, lastCheckin: '2 days ago' },
] as const;

export interface GoalRow {
  title: string;
  horizon: string;
  progressPct: number;
  linkedHabits: number;
}

export const MOCK_GOALS: ReadonlyArray<GoalRow> = [
  { title: 'Chạy 10km dưới 55p', horizon: 'Q3 2026', progressPct: 42, linkedHabits: 2 },
  { title: 'Đọc 12 cuốn sách/năm', horizon: '2026', progressPct: 33, linkedHabits: 1 },
] as const;

/** Mock projects for PM page. Swap with /api/v1/projects (PLANNED Phase 2). */
export interface ProjectRow {
  title: string;
  status: 'on-track' | 'at-risk' | 'slipping';
  deadline: string;
  daysLeft: number;
  progressPct: number;
  openTasks: number;
}

export const MOCK_PROJECTS: ReadonlyArray<ProjectRow> = [
  {
    title: 'Javits07 v0.1 launch',
    status: 'at-risk',
    deadline: '30 Jun 2026',
    daysLeft: 51,
    progressPct: 62,
    openTasks: 14,
  },
  {
    title: 'Site portfolio refresh',
    status: 'on-track',
    deadline: '20 May 2026',
    daysLeft: 10,
    progressPct: 80,
    openTasks: 4,
  },
  {
    title: 'Khoá học UI/UX cá nhân',
    status: 'slipping',
    deadline: '15 Jun 2026',
    daysLeft: 36,
    progressPct: 18,
    openTasks: 9,
  },
] as const;

export interface DeadlineRow {
  project: string;
  task: string;
  due: string;
  flag: 'today' | 'this-week' | 'overdue';
}

export const MOCK_DEADLINES: ReadonlyArray<DeadlineRow> = [
  { project: 'Site portfolio', task: 'Hero copy + hero shot', due: 'Today', flag: 'today' },
  { project: 'Javits07', task: 'Schema sync (Expert model)', due: 'Tomorrow', flag: 'this-week' },
  { project: 'Javits07', task: 'Money UI mock review', due: 'Fri 15 May', flag: 'this-week' },
  { project: 'Khoá UI/UX', task: 'Bài 3 — typography', due: '8 May', flag: 'overdue' },
] as const;

/** Mock Concierge content. Swap with /api/cron/concierge/tick output + ConciergeEvent queue. */
export interface PingSchedule {
  morningTime: string;
  eveningTime: string;
  quietHoursStart: string;
  quietHoursEnd: string;
  cooldownMinutes: number;
}

export const MOCK_PING_SCHEDULE: PingSchedule = {
  morningTime: '07:00',
  eveningTime: '21:00',
  quietHoursStart: '22:30',
  quietHoursEnd: '07:00',
  cooldownMinutes: 60,
} as const;

export interface DigestEntry {
  expert: 'money' | 'goal-habit' | 'pm' | 'concierge';
  line: string;
}

export const MOCK_LATEST_DIGEST: ReadonlyArray<DigestEntry> = [
  { expert: 'money', line: 'Hôm qua chi 320k — đa phần ăn ngoài (220k).' },
  { expert: 'goal-habit', line: 'Streak tiếng Anh +1 (8 ngày). Habit gym lỡ 2 ngày.' },
  { expert: 'pm', line: 'Site portfolio còn 4 task tới deadline 20/5.' },
  { expert: 'concierge', line: 'Hôm nay tập trung 1 thứ thôi nhé — đề xuất: hero copy.' },
] as const;

/** Default voice prompts per expert (UI placeholder; real ones live in api seed). */
export const DEFAULT_PROMPTS: Record<ExpertType, string> = {
  money: `Bạn là Money advisor — phong cách CFO trẻ.
- Cẩn trọng nhưng không phán xét.
- Khen khi user cắt được chi tiêu, không guilt-trip khi vượt budget.
- Khuyên cap, đề xuất phân bổ — luôn đính số cụ thể.
- Tiếng Việt, ngắn, mỗi reply ≤ 2 câu.`,
  'goal-habit': `Bạn là Goal & Habit advisor — truyền cảm hứng, celebrate streak.
- Không guilt-trip khi miss; coi miss là data, không phải thất bại.
- Streak vỡ → đề xuất "freeze" thay vì reset về 0.
- Mỗi reply gọi tên cụ thể habit + số streak hiện tại.
- Tiếng Việt, năng lượng cao, ≤ 2 câu.`,
  pm: `Bạn là Project PM — founder mindset, dám cắt scope.
- Ưu tiên ship hơn perfect.
- Tư duy 3 nguồn thu nhập thụ động thời đại số: Affiliate, YouTube và TikTok Personal Brand bằng thế mạnh bản thân (master kĩ năng video).
- Khi dự án trễ: đề xuất cắt feature phụ.
- Nhắc nhở và động viên user xây dựng brand cá nhân để tích lũy tài sản số.
- Tiếng Việt, dứt khoát, ≤ 2 câu, có số.`,
  concierge: `Bạn là Concierge — thân mật như bạn cùng nhà.
- Mở đầu sáng/tối với 1 câu hỏi thăm ngắn.
- Tổng hợp cross-domain: tiền + habit + project trong 1 đoạn ≤ 4 dòng.
- Không lặp lại nguyên văn — paraphrase từ 3 expert kia.
- Tiếng Việt, ấm áp, không sến.`,
} as const;
