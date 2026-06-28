import { startOfDay } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { db } from '../db';
import { getLLMForUser } from '../llm';
import { sendTelegramMessage } from './telegram';
import { env } from '../env';

const TZ = 'Asia/Ho_Chi_Minh';

/**
 * Get today's date (Vietnam timezone) as a plain Date at midnight UTC.
 * Used for the @db.Date field comparison.
 */
function todayVN(): Date {
  const nowVN = toZonedTime(new Date(), TZ);
  return startOfDay(nowVN);
}

/**
 * Use LLM to generate a daily checklist for a goal.
 * Returns an array of 5 concrete, hands-on tasks completable in ~5 minutes each.
 * Uses 7-day history (with completion status) to adapt difficulty.
 */
async function generateTasksFromLLM(
  userId: string,
  goal: { title: string; description: string | null; currentLevel: string | null },
  skills: { title: string; subSkills: { title: string }[] }[],
  existingTasks: { title: string; completed: boolean; date: Date }[],
): Promise<{ title: string; durationMinutes: number; type?: string; quizData?: any }[]> {
  const llm = await getLLMForUser(userId);

  const level = goal.currentLevel || 'beginner';
  const isLanguageGoal = level.startsWith('english_') || level.startsWith('japanese_') || level.startsWith('chinese_') || level.startsWith('korean_');

  let languageContext = '';
  if (isLanguageGoal) {
    const parts = level.split('_');
    const lang = parts[0];
    const lvl = (parts[1] || '').toUpperCase();

    let langName = '';
    let curriculum = '';
    let alphabetWarning = '';

    if (lang === 'english') {
      langName = 'tiếng Anh (English)';
      curriculum = 'Khung tham chiếu CEFR và tài liệu chuẩn Cambridge';
      if (lvl === 'A1') {
        alphabetWarning = '- BẮT BUỘC: Vì học viên học từ con số 0 (A1), hãy ưu tiên các bài tập về Bảng chữ cái tiếng Anh, Phonics (phát âm cơ bản), từ vựng chào hỏi sơ khai.';
      }
    } else if (lang === 'japanese') {
      langName = 'tiếng Nhật (Japanese)';
      curriculum = 'Giáo trình Minna no Nihongo (sơ cấp), Soumatoume & Shinkanzen Master (trung-cao cấp)';
      if (lvl === 'N5') {
        alphabetWarning = '- BẮT BUỘC: Vì học viên học từ con số 0 (N5), hãy bắt đầu từ bảng chữ cái Hiragana, Katakana, cách viết nét chữ và các mẫu câu chào hỏi nhập môn.';
      }
    } else if (lang === 'chinese') {
      langName = 'tiếng Trung (Chinese)';
      curriculum = 'Giáo trình HSK Standard Course và Boya Chinese';
      if (lvl === 'HSK1') {
        alphabetWarning = '- BẮT BUỘC: Vì học viên học từ con số 0 (HSK1), hãy bắt đầu từ hệ phiên âm Pinyin, quy tắc 4 thanh điệu (dấu), các nét viết cơ bản và từ vựng chào hỏi sơ đẳng.';
      }
    } else if (lang === 'korean') {
      langName = 'tiếng Hàn (Korean)';
      curriculum = 'Giáo trình tiếng Hàn Sogang, Đại học Quốc gia Seoul (SNU) hoặc Kyung Hee';
      if (lvl === 'TOPIK1') {
        alphabetWarning = '- BẮT BUỘC: Vì học viên học từ con số 0 (TOPIK1), hãy bắt đầu từ bảng chữ cái Hangul, cách ghép nguyên âm/phụ âm, quy tắc phát âm và câu chào hỏi nhập môn.';
      }
    }

    languageContext = `
=== CHUYÊN GIA BẢN XỨ & GIÁO TRÌNH CHUẨN ===
Bạn đóng vai trò là một người bản xứ (${langName}) trình độ cao nhất, có chuyên môn sư phạm xuất sắc.
Hãy thiết kế lộ trình nhiệm vụ bám sát giáo trình chuẩn: ${curriculum}.
Trình độ hiện tại của người học: ${lvl}.
${alphabetWarning}
`;
  }

  const skillContext =
    skills.length > 0
      ? [
          `=== KỸ NĂNG ĐÃ CÓ ===`,
          ...skills.map((s) => `- ${s.title}: ${s.subSkills.map((sub) => sub.title).join(', ')}`),
          ``,
        ].join('\n')
      : '';

  const historyContext =
    existingTasks.length > 0
      ? [
          `=== TASK ĐÃ THỰC HÀNH 7 NGÀY GẦN ĐÂY ===`,
          `(Dùng để: tránh lặp lại + đánh giá user đang ở đâu trong lộ trình)`,
          ...existingTasks.map((t) => {
            const dateStr = t.date.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
            const status = t.completed ? '✓' : '✗';
            return `${status} [${dateStr}] ${t.title}`;
          }),
          ``,
          `Lưu ý: ✓ = đã hoàn thành, ✗ = chưa hoàn thành. Nếu task bị bỏ qua nhiều lần, hãy cắt nhỏ hơn hoặc đổi hướng tiếp cận.`,
          ``,
        ].join('\n')
      : '';

  const prompt = [
    `Bạn là chuyên gia giảng dạy và huấn luyện cá nhân hóa, có chuyên môn sâu trong lĩnh vực liên quan đến mục tiêu của học viên.`,
    `Dựa trên mục tiêu bên dưới, hãy TỰ XÁC ĐỊNH vai trò phù hợp (ví dụ: gia sư tiếng Hàn, AI engineer, language coach, v.v.) và tư duy như một chuyên gia trong lĩnh vực đó.`,
    ``,
    `=== MỤC TIÊU HỌC VIÊN ===`,
    `Mục tiêu: ${goal.title}`,
    goal.description ? `Chi tiết: ${goal.description}` : '',
    goal.currentLevel
      ? `Trình độ hiện tại: ${goal.currentLevel}`
      : `Trình độ: chưa khai báo — hãy suy luận từ tên mục tiêu (ví dụ: TOPIK 4 → intermediate, HSK3 → beginner-intermediate).`,
    ``,
    languageContext,
    skillContext,
    historyContext,
    `=== DETECT DOMAIN & LOẠI TASK ===`,
    `Trước khi tạo task, hãy tự xác định domain của mục tiêu:`,
    ``,
    `• Ngôn ngữ (tiếng Hàn, Trung, Anh, Nhật...):`,
    `  → Task: nghe clip ngắn + viết lại, học 5 từ vựng + đặt câu, luyện phát âm 1 đoạn, dịch 2-3 câu...`,
    `  → KHÔNG: "đọc sách ngữ pháp", "em bài giảng"`,
    ``,
    `• Kỹ thuật / lập trình (AI, code, API...):`,
    `  → Task: viết đoạn code nhỏ, gọi 1 API, build 1 feature mini, debug lỗi cụ thể...`,
    `  → KHÔNG: "đọc docs", "nghiên cứu khái niệm"`,
    ``,
    `• Kỹ năng mềm / nghiệp vụ (design, marketing, sales...):`,
    `  → Task: viết 1 đoạn copy, phác thảo 1 layout, phân tích 1 case nhỏ...`,
    `  → KHÔNG: "tìm hiểu thêm về X", "research Y"`,
    ``,
    `• Kết hợp nhiều domain: ưu tiên domain chính, tích hợp domain phụ khi tự nhiên.`,
    ``,
    `=== NGUYÊN TẮC TẠO TASK ===`,
    isLanguageGoal ? `1. Tạo ĐÚNG 1 task dạng TRẮC NGHIỆM (Multiple Choice) cho HÔM NAY.` : `1. Tạo ĐÚNG 5 task cho HÔM NAY.`,
    isLanguageGoal ? `2. Dựa vào lịch sử thực hành, tạo một câu hỏi trắc nghiệm kiểm tra từ vựng, ngữ pháp, hoặc đọc hiểu phù hợp trình độ.` : `2. Mỗi task là 1 hành động thực hành — có VERB rõ ràng, có OUTPUT cụ thể.`,
    isLanguageGoal ? `3. Câu hỏi phải thiết thực, có 4 đáp án (A, B, C, D).` : `3. Hoàn thành được trong ≤5 phút — nếu khó hơn, cắt nhỏ hơn.`,
    isLanguageGoal ? `4. Cung cấp đáp án đúng, giải thích chi tiết, và nghĩa của các từ vựng quan trọng trong câu hỏi.` : `4. Sắp xếp: warm-up → core practice → challenge nhỏ.`,
    `5. Nếu task lịch sử bị ✗ nhiều: đơn giản hóa hoặc đổi cách tiếp cận`,
    `6. Nếu task lịch sử toàn ✓: tăng độ khó hoặc mở rộng khía cạnh mới`,
    `7. Mỗi ngày phải đưa user TIẾN GẦN HƠN đến mục tiêu — không giậm chân tại chỗ`,
    ``,
    `=== VÍ DỤ OUTPUT ===`,
    isLanguageGoal 
      ? `Mục tiêu "học tiếng Hàn TOPIK 1":\n→ [{"title": "Câu hỏi trắc nghiệm ngữ pháp", "durationMinutes": 5, "type": "QUIZ", "quizData": {"question": "Chọn từ điền vào chỗ trống: 저는 학생___.", "options": ["입니다", "입니까", "은", "는"], "correctAnswer": "입니다", "explanation": "입니다 là đuôi câu trần thuật lịch sự dùng cho danh từ.", "vocabMeaning": "저: tôi, 학생: học sinh"}}]` 
      : `Mục tiêu "học AI video use Claude":\n→ [{"title": "Gọi Claude API với prompt mô tả 1 scene video, in kết quả ra console (~5 phút)", "durationMinutes": 5}]`,
    ``,
    `=== OUTPUT ===`,
    `Chỉ trả về JSON array thuần, KHÔNG markdown, KHÔNG giải thích, KHÔNG text thừa:`,
    isLanguageGoal 
      ? `[{"title": "...", "durationMinutes": 5, "type": "QUIZ", "quizData": {"question": "...", "options": ["A", "B", "C", "D"], "correctAnswer": "A", "explanation": "...", "vocabMeaning": "..."}}]`
      : `[{"title": "...", "durationMinutes": 5}, ...]`,
  ]
    .filter(Boolean)
    .join('\n');

  let responseText = '';
  try {
    const result = await llm.generate({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      jsonMode: true,
    });
    
    let jsonStr = result.text.trim();
    const jsonMatch = jsonStr.match(/\[[\s\S]*\]/) || jsonStr.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonStr = jsonMatch[0];
    }

    let parsed = JSON.parse(jsonStr);
    
    // LLMs sometimes wrap the array in an object like { "tasks": [...] }
    if (parsed && !Array.isArray(parsed)) {
      const firstArrayValue = Object.values(parsed).find(v => Array.isArray(v));
      if (firstArrayValue) {
        parsed = firstArrayValue;
      }
    }

    if (!Array.isArray(parsed) || parsed.length < (isLanguageGoal ? 1 : 5)) {
      throw new Error('LLM returned fewer tasks than expected');
    }
    return parsed.slice(0, isLanguageGoal ? 1 : 5).map((item: any) => ({
      title: String(item.title || item),
      durationMinutes: Number(item.durationMinutes) || 5,
      type: item.type || 'TEXT',
      quizData: item.quizData || null,
    }));
  } catch (e) {
    console.error('[goal-checklist] LLM parse error:', e, { responseText });
    return [
      { title: `Thực hành 1 kỹ năng cơ bản liên quan đến "${goal.title}" (~5 phút)`, durationMinutes: 5 },
      { title: `Áp dụng ngay điều vừa học vào 1 ví dụ thực tế (~5 phút)`, durationMinutes: 5 },
      { title: `Kiểm tra lại bài làm, sửa 1 lỗi hoặc cải thiện 1 điểm (~5 phút)`, durationMinutes: 5 },
      { title: `Tạo 1 output nhỏ (câu, đoạn code, sketch...) liên quan đến mục tiêu (~5 phút)`, durationMinutes: 5 },
      { title: `Tự đánh giá: hôm nay học được gì, note lại 1 điểm cần cải thiện (~5 phút)`, durationMinutes: 5 },
    ];
  }
}

/**
 * Get today's checklist for a goal. If it doesn't exist yet, generate one via LLM.
 */
export async function getOrCreateTodayChecklist(goalId: string, userId: string) {
  const today = todayVN();

  // Check if already generated today
  const existing = await db.goalDailyChecklist.findUnique({
    where: { goalId_date: { goalId, date: today } },
    include: {
      tasks: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (existing) return existing;

  return generateAndSaveChecklist(goalId, userId, today);
}

/**
 * Force-regenerate today's checklist (wipes existing and creates fresh).
 */
export async function regenerateTodayChecklist(goalId: string, userId: string) {
  const today = todayVN();
  await db.goalDailyChecklist.deleteMany({ where: { goalId, date: today } });
  return generateAndSaveChecklist(goalId, userId, today);
}

async function generateAndSaveChecklist(goalId: string, userId: string, date: Date) {
  const [goal, skills, recentChecklists] = await Promise.all([
    db.goal.findFirst({ where: { id: goalId, userId } }),
    db.skillNote.findMany({
      where: { userId },
      include: { subSkills: true },
      take: 5,
    }),
    // Lấy 7 ngày gần nhất
    db.goalDailyChecklist.findMany({
      where: { goalId, date: { lt: date } },
      orderBy: { date: 'desc' },
      take: 7,
      include: { tasks: true },
    }),
  ]);

  if (!goal) throw new Error('Goal not found');

  // Flatten tasks từ 7 ngày
  const existingTasks = recentChecklists
    .flatMap((checklist) =>
      checklist.tasks.map((t) => ({
        title: t.title,
        completed: t.completed,
        date: checklist.date,
      }))
    );

  const generatedTasks = await generateTasksFromLLM(userId, goal, skills, existingTasks);

  const resultChecklist = await db.$transaction(async (tx) => {
    const checklist = await tx.goalDailyChecklist.create({
      data: {
        goalId,
        userId,
        date,
      },
    });

    await tx.goalDailyTask.createMany({
      data: generatedTasks.map((task) => ({
        checklistId: checklist.id,
        title: task.title,
        durationMinutes: task.durationMinutes,
        completed: false,
        type: task.type || 'TEXT',
        quizData: task.quizData || undefined,
      })),
    });

    return tx.goalDailyChecklist.findUnique({
      where: { id: checklist.id },
      include: { tasks: { orderBy: { createdAt: 'asc' } } },
    });
  });

  if (resultChecklist && resultChecklist.tasks.length > 0) {
    const lines = [
      `🎯 **Nhiệm vụ hôm nay cho mục tiêu:** ${goal.title}`,
      `Thời gian tạo: ${date.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`,
      ``,
      ...resultChecklist.tasks.map((t, idx) => `${idx + 1}. ${t.title} (~${t.durationMinutes}m)`),
      ``,
      `💡 Khi làm xong, hãy chat "Xong task [số]" hoặc nhấn nút bên dưới để cập nhật:`,
    ];
    const webappUrl = `${env.WEB_BASE_URL.replace(/\/$/, '')}/mini/goal-checklist`;
    const markup = {
      inline_keyboard: [[
        { text: "📋 Xem Checklist Nhiệm Vụ", web_app: { url: webappUrl } }
      ]]
    };
    sendTelegramMessage(userId, lines.join('\n'), markup).catch(console.error);
  }

  return resultChecklist;
}

/**
 * Toggle completion status of a GoalDailyTask.
 */
export async function toggleGoalDailyTask(
  taskId: string, 
  userId: string, 
  payload: { completed?: boolean; userAnswer?: string; userReason?: string }
) {
  // Verify ownership via checklist → goal → userId
  const task = await db.goalDailyTask.findFirst({
    where: {
      id: taskId,
      checklist: { userId },
    },
    include: {
      checklist: {
        include: { goal: true, tasks: true }
      }
    }
  });

  if (!task) throw new Error('Task not found');

  let isCorrect = undefined;
  if (task.type === 'QUIZ' && payload.userAnswer) {
    const quizData = task.quizData as any;
    if (quizData && quizData.correctAnswer) {
      isCorrect = payload.userAnswer === quizData.correctAnswer;
    }
  }

  const updatedTask = await db.goalDailyTask.update({
    where: { id: taskId },
    data: { 
      completed: payload.completed !== undefined ? payload.completed : task.completed,
      userAnswer: payload.userAnswer,
      userReason: payload.userReason,
      ...(isCorrect !== undefined ? { isCorrect } : {}),
    },
  });

  // If marking as completed, check if all tasks in checklist are now complete
  if (updatedTask.completed) {
    const allTasks = await db.goalDailyTask.findMany({
      where: { checklistId: task.checklistId },
    });
    const allCompleted = allTasks.every(t => t.completed);

    if (allCompleted) {
      // Fire and forget telegram message
      Promise.resolve().then(async () => {
        try {
          const llm = await getLLMForUser(userId);
          const prompt = `Học viên vừa hoàn thành toàn bộ checklist nhiệm vụ thực hành hôm nay cho mục tiêu "${task.checklist.goal.title}".
Dưới đây là các task học viên đã hoàn thành:
${allTasks.map(t => `- ${t.title}`).join('\n')}

Hãy tạo một đoạn tin nhắn ngắn gọn (dưới 100 chữ) bằng tiếng Việt để chúc mừng học viên, đồng thời TÓM TẮT lại kết quả/đầu ra mà họ đã đạt được hôm nay để tạo động lực.
Trả về nguyên văn tin nhắn, không cần bọc trong ngoặc kép. Không dài dòng.`;
          
          const result = await llm.generate({
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
          });

          const msg = `🎉 **HOÀN THÀNH CHECKLIST**\n\n${result.text.trim()}`;
          await sendTelegramMessage(userId, msg);
        } catch (e) {
          console.error('[goal-checklist] Failed to send completion message:', e);
        }
      });
    }
  }

  return updatedTask;
}

/**
 * Get checklist history for a goal.
 */
export async function getChecklistHistory(goalId: string, userId: string, limit = 7) {
  return db.goalDailyChecklist.findMany({
    where: { goalId, userId },
    include: { tasks: { orderBy: { createdAt: 'asc' } } },
    orderBy: { date: 'desc' },
    take: limit,
  });
}

/**
 * Append a new quiz task to an existing checklist.
 */
export async function appendNewQuizTask(checklistId: string, userId: string) {
  const checklist = await db.goalDailyChecklist.findUnique({
    where: { id: checklistId },
    include: { goal: true, tasks: true },
  });

  if (!checklist) throw new Error('Checklist not found');

  const skills = await db.skillNote.findMany({
    where: { userId },
    include: { subSkills: true },
    take: 5,
  });

  const recentChecklists = await db.goalDailyChecklist.findMany({
    where: { goalId: checklist.goalId, date: { lte: checklist.date } },
    orderBy: { date: 'desc' },
    take: 7,
    include: { tasks: true },
  });

  const existingTasks = recentChecklists.flatMap((cl) =>
    cl.tasks.map((t) => ({
      title: t.title,
      completed: t.completed,
      date: cl.date,
    }))
  );

  const generatedTasks = await generateTasksFromLLM(userId, checklist.goal, skills, existingTasks);

  if (generatedTasks.length > 0) {
    const task = generatedTasks[0]!;
    const createdTask = await db.goalDailyTask.create({
      data: {
        checklistId: checklist.id,
        title: task.title,
        durationMinutes: task.durationMinutes,
        completed: false,
        type: task.type || 'TEXT',
        quizData: task.quizData || undefined,
      },
    });
    return createdTask;
  }
  
  return null;
}
