import { z } from 'zod';
import { ExpertType } from '@prisma/client';
import { getLLMForUser } from '../llm';
import { db } from '../db';
import { Errors } from '../http/error';

/**
 * Multi-agent router — classify free-text input → expert type.
 *
 * Layered:
 *   1. Heuristic regex/keyword cho ~80% case obvious (số tiền → MONEY,
 *      "deadline" → PM, ...). Cheap, deterministic, không tốn LLM call.
 *   2. LLM fallback khi heuristic không khớp. Nếu confidence < threshold
 *      hoặc LLM không trả JSON valid → fallback CONCIERGE (per VISION §2.5
 *      rule 4: "Câu không rõ thuộc đâu → fallback về Concierge").
 *
 * Trả về `{ expertType, confidence, expertId }` — `expertId` là expert built-in
 * tương ứng của user. Nếu user disable expert đó → fallback CONCIERGE (route
 * tới Concierge expert luôn enabled mặc định).
 */

const FALLBACK_CONFIDENCE_THRESHOLD = 0.6;

const llmOutputSchema = z.object({
  expert_type: z.enum(['MONEY', 'GOAL_HABIT', 'PM', 'CONCIERGE']),
  confidence: z.number().min(0).max(1),
});

export interface RouteResult {
  expertType: ExpertType;
  confidence: number;
  /** Heuristic | llm | fallback — for logging/observability. */
  source: 'heuristic' | 'llm' | 'fallback';
}

// =====================================================================
// Heuristic layer
// =====================================================================

// Số tiền: "50k", "1.2m", "50000", "2tr", "1 triệu" — cùng amount semantics
// với apps/bot intent.py.
const MONEY_AMOUNT_RE = /(?:^|\s)(\d[\d.,]*)\s*(k|m|tr|triệu|nghìn|đ|vnd)\b/i;
const MONEY_KEYWORDS = [
  'chi tiêu',
  'tiêu',
  'mua',
  'tiết kiệm',
  'tiền nhà',
  'điện',
  'nước',
  'xăng',
  'cafe',
  'cà phê',
  'ăn',
  'ăn trưa',
  'ăn tối',
  'ăn sáng',
  'lương',
  'ngân sách',
  'budget',
  'expense',
  'báo cáo chi',
  'tổng chi',
  'tổng kết',
  'tình hình',
  'còn lại',
  'số dư',
  'tài chính',
  'hết bao nhiêu',
  'tiêu hết',
  'báo cáo',
  'thống kê',
];

const PM_KEYWORDS = [
  'deadline',
  'dự án',
  'project',
  'task',
  'sprint',
  'milestone',
  'launch',
  'release',
  'webapp',
  'feature',
  'bug',
  'ship',
  'gantt',
  'timeline',
  'roadmap',
  'cắt scope',
  'cắt feature',
];

const HABIT_KEYWORDS = [
  'thói quen',
  'habit',
  'streak',
  'mục tiêu',
  'goal',
  'tập gym',
  'tập thể dục',
  'chạy bộ',
  'thiền',
  'đọc sách',
  'học',
  'tiếng anh',
  'check-in',
  'checkin',
  'duy trì',
  'kiên trì',
  'milestone',
];

const CONCIERGE_GREETING_RE =
  /^(chào|hi|hello|hey|sáng nhé|tối nay|hôm nay sao|hôm nay thế nào|how are you|good morning|good night|chúc)/i;

function lower(s: string): string {
  return s.toLowerCase();
}

function matchesAny(text: string, keywords: ReadonlyArray<string>): boolean {
  const lo = lower(text);
  return keywords.some((k) => lo.includes(k));
}

/**
 * Pure-function heuristic classifier. No IO. Returns `null` when nothing
 * obvious matches → caller should fall back to LLM.
 */
export function heuristicRoute(text: string): RouteResult | null {
  const t = (text || '').trim();
  if (!t) return null;

  // Greeting / open-ended → Concierge với confidence cao.
  if (CONCIERGE_GREETING_RE.test(t)) {
    return { expertType: ExpertType.CONCIERGE, confidence: 0.85, source: 'heuristic' };
  }

  // Số tiền rõ ràng → MONEY (rất tin được).
  if (MONEY_AMOUNT_RE.test(t)) {
    return { expertType: ExpertType.MONEY, confidence: 0.95, source: 'heuristic' };
  }

  const isPm = matchesAny(t, PM_KEYWORDS);
  const isHabit = matchesAny(t, HABIT_KEYWORDS);
  const isMoney = matchesAny(t, MONEY_KEYWORDS);

  // Một keyword class match rõ ràng và không ambiguous với class khác → confidence 0.75.
  const matches: ExpertType[] = [];
  if (isMoney) matches.push(ExpertType.MONEY);
  if (isHabit) matches.push(ExpertType.GOAL_HABIT);
  if (isPm) matches.push(ExpertType.PM);

  if (matches.length === 1) {
    return { expertType: matches[0]!, confidence: 0.75, source: 'heuristic' };
  }

  // Ambiguous (multiple matches) hoặc no match → trả null để LLM xử.
  return null;
}

// =====================================================================
// LLM layer
// =====================================================================

const SYSTEM_PROMPT = [
  'Bạn là router classify câu nói của user vào 1 trong 4 expert.',
  'Đầu vào: 1 tin nhắn ngắn từ user.',
  'Đầu ra: JSON đúng schema, KHÔNG kèm văn bản ngoài JSON.',
  'Schema: { "expert_type": "MONEY"|"GOAL_HABIT"|"PM"|"CONCIERGE", "confidence": number 0..1 }',
  '',
  'Định nghĩa expert:',
  '- MONEY: chi tiêu, ngân sách, tiền nhà, ăn uống, mua sắm, lương, đầu tư, tiết kiệm.',
  '- GOAL_HABIT: thói quen lặp lại (gym, đọc sách, học), mục tiêu cá nhân, streak, milestone.',
  '- PM: dự án có deliverable + deadline (vd webapp, feature, sprint), task, timeline.',
  '- CONCIERGE: câu hỏi thăm chung, không rõ domain, daily check-in, smalltalk.',
  '',
  'Confidence: 0.9+ nếu rõ ràng, 0.6-0.9 nếu khá chắc, < 0.6 nếu mơ hồ → vẫn trả nhưng gọi CONCIERGE.',
  'Không trả CUSTOM. Nếu không khớp 3 expert chuyên môn → CONCIERGE.',
].join('\n');

const FENCE_RE = /^```(?:json)?\s*|\s*```$/g;
function stripFence(s: string): string {
  return s.replace(FENCE_RE, '').trim();
}

async function llmRoute(userId: string, text: string): Promise<RouteResult> {
  const llm = await getLLMForUser(userId);
  const out = await llm.generate({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: text },
    ],
    temperature: 0,
    maxTokens: 64,
    jsonMode: true,
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripFence(out.text));
  } catch {
    return {
      expertType: ExpertType.CONCIERGE,
      confidence: 0,
      source: 'fallback',
    };
  }

  const result = llmOutputSchema.safeParse(parsed);
  if (!result.success) {
    return {
      expertType: ExpertType.CONCIERGE,
      confidence: 0,
      source: 'fallback',
    };
  }

  // Zod already guarded the union — safe to narrow.
  const expertType = result.data.expert_type as ExpertType;
  const confidence = result.data.confidence;

  if (confidence < FALLBACK_CONFIDENCE_THRESHOLD) {
    return { expertType: ExpertType.CONCIERGE, confidence, source: 'fallback' };
  }

  return { expertType, confidence, source: 'llm' };
}

// =====================================================================
// Public API
// =====================================================================

export const routeMessageSchema = z.object({
  message: z.string().trim().min(1).max(2000),
});
export type RouteMessageInput = z.infer<typeof routeMessageSchema>;

/**
 * Classify a message → expert type. Heuristic first, LLM fallback.
 *
 * If `userId` is omitted, only the heuristic layer runs and the result
 * defaults to CONCIERGE on miss. This keeps unit tests offline.
 */
export async function classifyIntent(message: string, userId?: string): Promise<RouteResult> {
  const heuristic = heuristicRoute(message);
  if (heuristic) return heuristic;

  if (!userId) {
    return { expertType: ExpertType.CONCIERGE, confidence: 0, source: 'fallback' };
  }

  try {
    return await llmRoute(userId, message);
  } catch {
    // LLM unreachable / not configured → safe fallback.
    return { expertType: ExpertType.CONCIERGE, confidence: 0, source: 'fallback' };
  }
}

/**
 * Resolve `expertType` → expert id của user. Nếu expert đó disable hoặc không
 * tồn tại, fallback về Concierge (luôn được seed mặc định, isEnabled=true).
 */
export async function resolveExpertId(
  userId: string,
  expertType: ExpertType,
): Promise<{ expertId: string; expertType: ExpertType }> {
  const target = await db.expert.findFirst({
    where: { userId, type: expertType, isEnabled: true },
    select: { id: true, type: true },
  });
  if (target) return { expertId: target.id, expertType: target.type };

  const concierge = await db.expert.findFirst({
    where: { userId, type: ExpertType.CONCIERGE, isEnabled: true },
    select: { id: true, type: true },
  });
  if (!concierge) {
    // Should never happen if seedDefaultExperts ran on signup.
    throw Errors.unprocessable('No enabled expert found. Re-run signup seed or enable Concierge.');
  }
  return { expertId: concierge.id, expertType: concierge.type };
}

/** End-to-end: classify + resolve to a concrete expertId for the user. */
export async function routeMessage(userId: string, message: string) {
  const route = await classifyIntent(message, userId);
  const resolved = await resolveExpertId(userId, route.expertType);
  return {
    expertId: resolved.expertId,
    expertType: resolved.expertType,
    confidence: route.confidence,
    source: route.source,
  };
}

export { ExpertType };
