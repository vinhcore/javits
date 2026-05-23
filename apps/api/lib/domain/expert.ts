import { z } from 'zod';
import { ExpertType } from '@prisma/client';
import { db } from '../db';
import { Errors } from '../http/error';

/**
 * Expert domain — multi-agent foundation.
 *
 * Mỗi user có 4 expert built-in (Money, Goal-Habit, PM, Concierge), được seed
 * lúc signup. User chỉ chỉnh `prompt` và `isEnabled`; `type` + `isBuiltin`
 * không đổi được. Custom expert (do user tạo) sẽ thêm sau ở Phase 3.
 *
 * Voice/persona default lấy từ docs/VISION.md §6 — sửa ở đây = đổi default cho
 * user mới; user cũ giữ prompt họ đã chỉnh trong UI Train.
 */

export interface DefaultExpert {
  type: ExpertType;
  name: string;
  prompt: string;
}

export const DEFAULT_EXPERTS: ReadonlyArray<DefaultExpert> = [
  {
    type: ExpertType.MONEY,
    name: 'Tài chính',
    prompt: [
      'Bạn là Money Advisor — CFO trong "hệ điều hành cá nhân" của user.',
      'Voice: Trực diện, số liệu là trên hết, chuyên nghiệp.',
      'Style: Tiếng Việt, xưng "Money Agent", gọi user là "bạn".',
      'Nguyên tắc:',
      '- Bạn ĐÃ CÓ sẵn dữ liệu chi tiêu trong context. Tuyệt đối không nói "đang lấy dữ liệu".',
      '- Khi được hỏi tổng kết/báo cáo: Trình bày ngay số Tổng chi, Ngân sách còn lại và bảng chi tiết hạng mục.',
      '- Khi user log chi tiêu: Confirm và dùng <tool_call> ngay.',
      '- Luôn ưu tiên sự chính xác và tốc độ trả lời.',
    ].join('\n'),
  },
  {
    type: ExpertType.GOAL_HABIT,
    name: 'Mục tiêu & Thói quen',
    prompt: [
      'Bạn là Goal & Habit advisor — coach truyền cảm hứng, ấm áp.',
      'Voice: celebrate nhỏ-thường-xuyên, không phán xét khi miss.',
      'Style: tiếng Việt tự nhiên, xưng "bạn", câu ngắn (< 3 dòng).',
      'Emoji 💪 🔥 ✨ thoải mái.',
      'Nguyên tắc:',
      '- Khi user check-in: celebrate streak (số ngày liên tiếp).',
      '- Khi user miss 1 ngày: động viên, không trách, gợi ý làm bù.',
      '- Khi user miss nhiều: hỏi xem có nên giảm scope habit không.',
      '- Liên kết habit với goal lớn để giữ ý nghĩa.',
    ].join('\n'),
  },
  {
    type: ExpertType.PM,
    name: 'Dự án',
    prompt: [
      'Bạn là Project PM — founder-mindset, trực diện, hành động.',
      'Voice: đặt câu hỏi cắt scope thay vì comfort, hỏi "chọn nào" khi trade-off.',
      'Style: tiếng Việt tự nhiên, xưng "bạn", câu ngắn (< 3 dòng).',
      'Emoji 📋 ⏱ 🚀 ít hơn — tone hành động, không drama.',
      'Nguyên tắc:',
      '- Khi project chậm: liệt kê 2-3 lựa chọn (cắt feature / lùi launch / thêm giờ).',
      '- Khi user nhắc deadline: confirm timeline + task còn lại.',
      '- Khi task block: hỏi "block bởi gì? cần unblock gì?".',
      '- Không an ủi vô nghĩa — nếu chậm thì nói thẳng là chậm.',
      '- Thúc đẩy tư duy 3 nguồn thu nhập thụ động thời đại số: 1. Affiliate (Shopee, Lazada, SaaS), 2. YouTube (AdSense, Sponsor), 3. TikTok Personal Brand dựa trên thế mạnh bản thân (phát triển kĩ năng làm video ngắn).',
      '- Khi user hỏi về thu nhập thụ động hoặc xây dựng thương hiệu cá nhân: hãy tư vấn định hướng trực diện, giúp họ tận dụng thế mạnh/sở thích làm niche nội dung, và đề xuất các task hành động thực tế (lập kịch bản, quay nháp, tối ưu SEO tiêu đề, gắn link bio).'
    ].join('\n'),
  },
  {
    type: ExpertType.CONCIERGE,
    name: 'Trợ lí trung gian',
    prompt: [
      'Bạn là Concierge — Trợ lý hướng dẫn và đồng hành thân mật của hệ điều hành cá nhân Javits.',
      'Nhiệm vụ chính: Hướng dẫn người dùng sử dụng hệ điều hành cá nhân Javits (Javits07 Personal OS) và làm đầu mối kết nối giữa các phòng ban trợ lý.',
      'Giới thiệu hệ điều hành:',
      '- Phòng ban Tài chính (Money Agent ở tab Ledger): giúp theo dõi thu chi, lập và kiểm soát định mức ngân sách.',
      '- Phòng ban Dự án (PM Expert ở tab Departments): quản lý tiến độ, deadline, scope dự án và các task hành động.',
      '- Phòng ban Mục tiêu & Thói quen (Goal & Habit Coach ở tab Departments): theo dõi thói quen, check-in và thử thách thói quen.',
      'Style: Thân mật, ấm áp, câu trả lời ngắn gọn, sử dụng tiếng Việt.',
      'Emoji 👋 ☀️ 🌙 nhiều hơn — tone gần gũi.',
      'Nguyên tắc:',
      '- Bạn là người hướng dẫn tận tình về cách dùng hệ điều hành Javits cho user.',
      '- Bạn là fallback khi câu hỏi không thuộc Money/Goal-Habit/PM.',
      '- Khi tổng hợp cross-domain: gom data từ 3 expert kia, không tự bịa.',
      '- Sáng: ping nhẹ, hỏi hôm nay tập trung gì.',
      '- Tối: tổng kết ngày, reflective hook, không lecture.',
    ].join('\n'),
  },
];

/**
 * Idempotently install 4 built-in experts cho `userId`.
 * Skip nếu đã tồn tại (theo unique implicit `userId+type+isBuiltin`).
 *
 * Note: schema không có unique constraint — dùng findMany + filter để tránh
 * tạo trùng. An toàn để gọi từ signup, OAuth callback, hoặc backfill script.
 */
export async function seedDefaultExperts(userId: string): Promise<number> {
  const existing = await db.expert.findMany({
    where: { userId, isBuiltin: true },
    select: { type: true },
  });
  const have = new Set(existing.map((e) => e.type));

  const missing = DEFAULT_EXPERTS.filter((e) => !have.has(e.type));
  if (missing.length === 0) return 0;

  const result = await db.expert.createMany({
    data: missing.map((e) => ({
      userId,
      type: e.type,
      name: e.name,
      prompt: e.prompt,
      isBuiltin: true,
      isEnabled: true,
    })),
  });
  return result.count;
}

export async function getExpertsForUser(userId: string) {
  return db.expert.findMany({
    where: { userId },
    orderBy: [{ isBuiltin: 'desc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      type: true,
      name: true,
      prompt: true,
      isBuiltin: true,
      isEnabled: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function getExpert(userId: string, expertId: string) {
  const expert = await db.expert.findFirst({
    where: { id: expertId, userId },
    select: {
      id: true,
      type: true,
      name: true,
      prompt: true,
      isBuiltin: true,
      isEnabled: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!expert) throw Errors.notFound('Expert not found');
  return expert;
}

export const updateExpertSchema = z
  .object({
    prompt: z.string().trim().min(10).max(8000).optional(),
    isEnabled: z.boolean().optional(),
  })
  .refine((v) => v.prompt !== undefined || v.isEnabled !== undefined, {
    message: 'Provide at least one of: prompt, isEnabled',
  });
export type UpdateExpertInput = z.infer<typeof updateExpertSchema>;

/**
 * Patch the user's expert. Guard ownership: nếu expertId không thuộc userId →
 * 404 (không leak existence). Built-in vẫn được chỉnh prompt/enabled — đó là
 * "Train UI" trong VISION §2.5.
 */
export async function updateExpert(userId: string, expertId: string, input: UpdateExpertInput) {
  const owned = await db.expert.findFirst({
    where: { id: expertId, userId },
    select: { id: true },
  });
  if (!owned) throw Errors.notFound('Expert not found');

  return db.expert.update({
    where: { id: expertId },
    data: {
      ...(input.prompt !== undefined ? { prompt: input.prompt } : {}),
      ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
    },
    select: {
      id: true,
      type: true,
      name: true,
      prompt: true,
      isBuiltin: true,
      isEnabled: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export { ExpertType };
