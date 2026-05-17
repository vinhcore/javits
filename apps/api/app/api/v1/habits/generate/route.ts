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

    // Map currentLevel values to human friendly strings
    const currentLevelStr = (goal as any).currentLevel 
      ? ((goal as any).currentLevel === 'beginner' ? 'Mới bắt đầu (Beginner)' 
         : (goal as any).currentLevel === 'intermediate' ? 'Đã biết cơ bản (Intermediate)' 
         : 'Đã có kinh nghiệm (Advanced)')
      : 'Mới bắt đầu (Beginner)';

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
   - Nếu là Mới bắt đầu: các hành động cực kỳ sơ đẳng, làm quen với khái niệm, thiết lập môi trường.
   - Nếu là Đã biết cơ bản: ôn tập nhanh, giải 1 bài tập nhỏ, thực hành 1 tính năng nhỏ.
   - Nếu là Đã có kinh nghiệm: đọc 1 bài viết tech blog ngắn, tối ưu 1 đoạn code ngắn, xem 1 design pattern.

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
    if (jsonStr.startsWith('```json')) {
      jsonStr = jsonStr.replace(/^```json/, '').replace(/```$/, '').trim();
    } else if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```/, '').replace(/```$/, '').trim();
    }

    const suggestedHabits = JSON.parse(jsonStr);

    // Save suggested habits to DB
    const createdHabits = await Promise.all(
      suggestedHabits.map((h: any) => 
        db.habit.create({
          data: {
            userId,
            goalId,
            title: h.title,
            description: h.description,
            cadence: h.cadence || 'DAILY',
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
