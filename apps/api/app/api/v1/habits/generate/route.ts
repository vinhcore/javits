import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { db } from '@/lib/db';
import { ok, fail } from '@/lib/http/response';
import { getLLMForUser } from '@/lib/llm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const { goalId } = await req.json();

    if (!goalId) {
      throw new Error('Goal ID is required');
    }

    const goal = await db.goal.findUnique({
      where: { id: goalId, userId },
    });
    if (!goal) {
      throw new Error('Goal not found');
    }

    const llm = await getLLMForUser(userId);

    const currentLevel = (goal as any).currentLevel || 'beginner';
    let currentLevelStr = '';
    const levelMap: Record<string, string> = {
      beginner: 'Mới bắt đầu (Beginner)',
      intermediate: 'Cơ bản (Intermediate)',
      advanced: 'Nâng cao (Advanced)',
      english_a1: 'Tiếng Anh - Cấp độ A1 (Từ con số 0: bảng chữ cái, phát âm cơ bản)',
      english_a2: 'Tiếng Anh - Cấp độ A2 (Hội thoại đơn giản)',
      english_b1: 'Tiếng Anh - Cấp độ B1 (Giao tiếp công việc cơ bản)',
      english_b2: 'Tiếng Anh - Cấp độ B2 (Làm việc quốc tế)',
      english_c1: 'Tiếng Anh - Cấp độ C1 (Thành thạo nâng cao)',
      english_c2: 'Tiếng Anh - Cấp độ C2 (Gần native)',
      japanese_n5: 'Tiếng Nhật - Cấp độ N5 (Từ con số 0: bảng chữ cái Hiragana/Katakana, ngữ pháp sơ cấp)',
      japanese_n4: 'Tiếng Nhật - Cấp độ N4 (Hội thoại cơ bản)',
      japanese_n3: 'Tiếng Nhật - Cấp độ N3 (Trung cấp)',
      japanese_n2: 'Tiếng Nhật - Cấp độ N2 (Làm việc công ty Nhật)',
      japanese_n1: 'Tiếng Nhật - Cấp độ N1 (Cao cấp)',
      chinese_hsk1: 'Tiếng Trung - Cấp độ HSK1 (Từ con số 0: phiên âm Pinyin, nét viết cơ bản)',
      chinese_hsk2: 'Tiếng Trung - Cấp độ HSK2 (Hội thoại ngắn)',
      chinese_hsk3: 'Tiếng Trung - Cấp độ HSK3 (Sinh hoạt thường ngày)',
      chinese_hsk4: 'Tiếng Trung - Cấp độ HSK4 (Làm việc cơ bản)',
      chinese_hsk5: 'Tiếng Trung - Cấp độ HSK5 (Đọc báo, xem phim)',
      chinese_hsk6: 'Tiếng Trung - Cấp độ HSK6 (Thành thạo cao)',
      korean_topik1: 'Tiếng Hàn - Cấp độ TOPIK1 (Từ con số 0: bảng chữ cái Hangul, ghép nguyên/phụ âm)',
      korean_topik2: 'Tiếng Hàn - Cấp độ TOPIK2 (Cơ bản)',
      korean_topik3: 'Tiếng Hàn - Cấp độ TOPIK3 (Trung cấp thấp)',
      korean_topik4: 'Tiếng Hàn - Cấp độ TOPIK4 (Làm việc/học tập)',
      korean_topik5: 'Tiếng Hàn - Cấp độ TOPIK5 (Cao cấp)',
      korean_topik6: 'Tiếng Hàn - Cấp độ TOPIK6 (Thành thạo)',
    };
    currentLevelStr = levelMap[currentLevel] || currentLevel;

    const isLanguageGoal = currentLevel.startsWith('english_') || currentLevel.startsWith('japanese_') || currentLevel.startsWith('chinese_') || currentLevel.startsWith('korean_');

    const prompt = `Bạn là một chuyên gia hàng đầu thế giới về học tập và xây dựng thói quen (đặc biệt là phương pháp Tiny Habits và Atomic Habits). 
Mục tiêu học tập của người dùng là: "${goal.title}".
Mô tả lộ trình: "${goal.description || ''}".
Trình độ hiện tại của người dùng: "${currentLevelStr}".

Hãy đề xuất chính xác 3 thói quen (habits) hàng ngày cụ thể, thực tế và có thể đo lường được để giúp họ tiến gần hơn đến mục tiêu này.

QUAN TRỌNG NHẤT:
1. Thói quen phải cực kỳ NHẸ NHÀNG, siêu nhỏ (micro-habits) để người dùng có thể HOÀN THÀNH DƯỚI 5 PHÚT mỗi ngày. Điều này giúp loại bỏ mọi rào cản tâm lý và xây dựng kỷ luật bền vững.
   - Ví dụ thay vì "Đọc 20 trang sách", hãy gợi ý: "Đọc 1 trang sách" hoặc "Đọc 2 trang sách chuyên ngành".
   - Ví dụ thay vì "Code 30 phút", hãy gợi ý: "Mở code editor và viết ít nhất 3 dòng code" hoặc "Xem lại 1 bài học 2 phút".
2. Thói quen phải phù hợp hoàn hảo với TRÌNH ĐỘ HIỆN TẠI của người dùng ("${currentLevelStr}"):
   - Nếu là trình độ Mới bắt đầu / Từ con số 0 (A1, N5, HSK1, TOPIK1): các hành động phải tập trung học bảng chữ cái, phát âm cơ bản, viết 3 nét chữ hoặc nghe 1 bài hát thiếu nhi.
   - Nếu là các cấp độ cao hơn: ôn tập nhanh, đặt 1 câu ví dụ, ghi âm 1 phút nói tự do.
3. Nếu đây là mục tiêu học ngoại ngữ:
   - Gợi ý các thói quen cực kỳ tập trung vào các phương pháp học thực hành hiệu quả: Nghe (Listening), Nhại/Shadowing (Mimicking), Nói (Speaking), Đọc (Reading), và Viết (Writing). 
   - Ví dụ: "Luyện nghe nhại (shadowing) 2 phút theo video ngắn", "Tự nói và ghi âm 2 câu ngắn", "Đọc to 3 câu hội thoại", "Viết 1 câu nhật ký ngắn", "Học phát âm 2 âm tiết".

Mỗi thói quen trong danh sách trả về phải có:
1. "title": ngắn gọn, hành động cụ thể, bắt buộc mô tả hành động dưới 5 phút (ví dụ: "Đọc 2 trang sách React", "Viết 5 dòng code").
2. "description": Giải thích tại sao thói quen siêu nhỏ này quan trọng cho trình độ hiện tại và cách nó giúp đạt mục tiêu lâu dài.
3. "cadence": "DAILY".

Trả về định dạng JSON là một mảng gồm đúng 3 object: [{"title": "...", "description": "...", "cadence": "DAILY"}].
Chỉ trả về JSON, không giải thích gì thêm.`;

    const output = await llm.generate({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      jsonMode: true,
    });

    // Clean JSON if needed (sometimes LLMs wrap in ```json ... ```)
    let jsonStr = output.text.trim();
    const jsonMatch = jsonStr.match(/\[[\s\S]*\]/) || jsonStr.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonStr = jsonMatch[0];
    }

    let suggestedHabits = JSON.parse(jsonStr);
    
    // LLMs sometimes wrap the array in an object like { "habits": [...] }
    if (suggestedHabits && !Array.isArray(suggestedHabits)) {
      if (Array.isArray(suggestedHabits.habits)) {
        suggestedHabits = suggestedHabits.habits;
      } else {
        // Find the first array value in the object
        const firstArrayValue = Object.values(suggestedHabits).find(v => Array.isArray(v));
        if (firstArrayValue) {
          suggestedHabits = firstArrayValue;
        } else {
          throw new Error('LLM did not return a valid array of habits');
        }
      }
    }

    // Save suggested habits to DB
    const createdHabits = await Promise.all(
      suggestedHabits.map((h: any) => 
        db.habit.create({
          data: {
            userId,
            goalId,
            title: h.title,
            description: h.description,
            cadence: ['DAILY', 'WEEKLY', 'CUSTOM'].includes(h.cadence?.toUpperCase()) ? h.cadence.toUpperCase() : 'DAILY',
          }
        })
      )
    );

    return ok(createdHabits);
  } catch (error) {
    console.error('[HABITS_GENERATE]', error);
    return fail(error);
  }
}
