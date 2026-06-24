import { ExpertType } from '@prisma/client';
import { getLLMForUser } from '../llm';
import { db } from '../db';
import { Errors } from '../http/error';
import { routeMessage, resolveExpertId } from './router';
import { getMonthlyFinancialSummary, getBudgetWarning } from './money';
import { createExpense } from './expense';
import { seedDefaultCategories } from './category';
import { getPmSummary } from './pm';
import { startOfDay } from 'date-fns';
import { getOrCreateTodayChecklist, toggleGoalDailyTask } from './goal-checklist';
import { getGmailSummary } from './gmail';

/**
 * Chat domain — handling multi-agent conversations.
 */

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatResult {
  text: string;
  expertType: ExpertType;
  expertId: string;
  toolExecuted?: string;
}

/**
 * Main entrypoint for the Bot to talk to an Expert.
 * 1. Routes or resolves the message to an expert.
 * 2. Injects context based on the expert type.
 * 3. Generates response using the user's LLM.
 * 4. (Agentic) Parses and executes tool calls if present.
 */
export async function chatWithExpert(
  userId: string,
  message: string,
  source: 'WEB' | 'BOT' = 'BOT',
  history: ChatMessage[] = [],
  forcedExpertType?: ExpertType,
): Promise<ChatResult> {
  // 1. Route message or resolve forced expert
  let expertId: string;
  let expertType: ExpertType;

  if (forcedExpertType) {
    const resolved = await resolveExpertId(userId, forcedExpertType);
    expertId = resolved.expertId;
    expertType = resolved.expertType;
  } else {
    const routed = await routeMessage(userId, message);
    expertId = routed.expertId;
    expertType = routed.expertType;
  }

  // 2. Get Expert details
  const expert = await db.expert.findUnique({
    where: { id: expertId },
  });
  if (!expert) throw Errors.notFound('Expert not found');

  // 3. Prepare Context & Instructions
  let context = '';
  let extraInstructions = '';
  // summary is hoisted here so the tool-call loop can pass it to getBudgetWarning
  // without an extra DB round-trip.
  let summary: Awaited<ReturnType<typeof getMonthlyFinancialSummary>> | undefined;

  if (expertType === ExpertType.MONEY) {
    // Ensure all default categories exist (backfill for newly added ones like misc).
    await seedDefaultCategories(userId);

    // Fetch current + previous month in parallel for trend comparison.
    const [currentMonth, lastMonth] = await Promise.all([
      getMonthlyFinancialSummary(userId, 0),
      getMonthlyFinancialSummary(userId, -1),
    ]);
    summary = currentMonth;
    const budgetStatus =
      summary.totalBudget > 0
        ? `Ngân sách: ${summary.totalBudget.toLocaleString('vi-VN')} VND (Còn lại: ${summary.totalRemaining.toLocaleString('vi-VN')} VND)`
        : 'Chưa thiết lập ngân sách tổng.';

    // Total trend vs last month
    const totalDiff = summary.totalSpent - lastMonth.totalSpent;
    const trendLine =
      lastMonth.totalSpent > 0
        ? `${totalDiff >= 0 ? '📈' : '📉'} So tháng trước (${lastMonth.period}): ${lastMonth.totalSpent.toLocaleString('vi-VN')} VND (${totalDiff >= 0 ? '+' : ''}${((totalDiff / lastMonth.totalSpent) * 100).toFixed(0)}%)`
        : '';

    const savingsReport = summary.savingsBudget
      ? `Tiết kiệm: ${summary.savingsSpent.toLocaleString('vi-VN')} / ${summary.savingsBudget.toLocaleString('vi-VN')} VND (${((summary.savingsSpent / summary.savingsBudget) * 100).toFixed(0)}%)`
      : `Tiết kiệm: ${summary.savingsSpent.toLocaleString('vi-VN')} VND (Chưa có mục tiêu)`;

    context = [
      '### BÁO CÁO TÀI CHÍNH THÁNG NÀY',
      `Tổng chi: ${summary.totalSpent.toLocaleString('vi-VN')} VND`,
      budgetStatus,
      savingsReport,
      ...(trendLine ? [trendLine] : []),
      '',
      'Chi tiết từng mục (đã tiêu / định mức / trend vs tháng trước):',
      ...summary.categories.map((c) => {
        const budgetStr = c.budgetCap
          ? `/ ${c.budgetCap.toLocaleString('vi-VN')}`
          : '(không có định mức)';
        const percentStr = c.percentUsed ? `${c.percentUsed.toFixed(0)}%` : '??%';

        const filledCount = Math.min(10, Math.floor((c.percentUsed || 0) / 10));
        const progress = `[${'='.repeat(filledCount)}${'-'.repeat(10 - filledCount)}]`;

        const warning = c.isOverBudget ? ' ⚠️ VƯỢT' : '';

        // Per-category trend
        const lastCat = lastMonth.categories.find((lc) => lc.categoryCode === c.categoryCode);
        let catTrend = '';
        if (lastCat && lastCat.spent > 0) {
          const diff = c.spent - lastCat.spent;
          const pct = ((diff / lastCat.spent) * 100).toFixed(0);
          catTrend = ` [${diff >= 0 ? '+' : ''}${pct}% vs T-1]`;
        }

        return `- ${c.categoryName}: ${c.spent.toLocaleString('vi-VN')} ${budgetStr} ${progress} ${percentStr}${warning}${catTrend}`;
      }),
    ].join('\n');

    extraInstructions = [
      '',
      '### QUY TẮC QUAN TRỌNG (DỮ LIỆU CÓ SẴN)',
      '1. Dữ liệu tài chính tháng này đã được cung cấp trong phần BÁO CÁO TÀI CHÍNH THÁNG NÀY bên trên.',
      '2. BẠN CÓ ĐẦY ĐỦ THÔNG TIN ĐỂ TRẢ LỜI. Tuyệt đối KHÔNG ĐƯỢC trả lời theo kiểu "để mình đi lấy dữ liệu" hoặc "đang truy xuất dữ liệu".',
      '3. TUYỆT ĐỐI KHÔNG GỌI TOOL khi chỉ cần xem báo cáo hoặc trả lời thông tin đã có sẵn. Chỉ gọi tool khi user yêu cầu LƯU một khoản chi mới hoặc thay đổi ngân sách.',
      '4. Khi trả lời thì phải lấy dữ liệu thật từ hệ thống, không được bịa ra số liệu, không được trả lời quá chung chung.',
      '',
      '### HƯỚNG DẪN TRẢ LỜI (MONEY AGENT)',
      '1. Khi user yêu cầu "tổng kết", "tình hình", "báo cáo": Trình bày ngay lập tức báo cáo từ dữ liệu được cung cấp. Sử dụng emoji (💰 📊 📉) và thanh progress để bản báo cáo sinh động.',
      '2. Khi user hỏi "còn bao nhiêu tiền": Trả lời con số tổng còn lại trước, sau đó gợi ý 2-3 mục chi tiêu còn nhiều nhất.',
      '3. Khi user hỏi về "tiết kiệm": Trình bày rõ số tiền đã tiết kiệm được và còn bao nhiêu nữa để đạt mục tiêu tháng. Nếu chưa có mục tiêu, hãy gợi ý user thiết lập mục tiêu tiết kiệm.',
      '4. Khi user hỏi so sánh tháng trước: Dùng cột [+X% vs T-1] trong báo cáo để trả lời chính xác từng hạng mục.',
      '5. Nếu dữ liệu trống (Tổng chi: 0): Nhắc user bắt đầu ghi chép bằng cách nhắn tin như "50k cafe".',
      '',
      '### TOOL CALLING (AGENTIC)',
      '1. Nếu user muốn GHI CHI TIÊU (vd: "vừa ăn phở 50k"): gọi tool expense_add.',
      '2. Nếu user muốn THIẾT LẬP NGÂN SÁCH (vd: "định mức tháng này là 5tr", "ngân sách cafe là 500k"): gọi tool money_set_budget.',
      '',
      'Định dạng gọi tool:',
      '- <tool_call>expense_add({"amount": 50000, "category_code": "daily_food", "note": "ăn phở"})</tool_call>',
      '- <tool_call>money_set_budget({"amount": 5000000, "category_code": "total"})</tool_call>',
      '',
      'Danh sách category_code hợp lệ: savings, rent, daily_food, utilities, snacks, reserve, misc, invest_stocks, invest_crypto, invest_gold, total.',
      'Nếu user nói "ngân sách tổng" hoặc "định mức chung" mà không chỉ rõ hạng mục nào, hãy dùng "total".',
    ].join('\n');
  } else if (expertType === ExpertType.PM) {
    const pmSummary = await getPmSummary(userId);
    const goals = await db.goal.findMany({ where: { userId, status: 'ACTIVE' } });

    context = [
      '### BÁO CÁO DỰ ÁN & CÔNG VIỆC',
      `Dự án đang chạy: ${pmSummary.activeProjects}`,
      `Task đang mở: ${pmSummary.openTasks} (Sắp tới hạn: ${pmSummary.upcomingDeadlines}, Quá hạn: ${pmSummary.overdueTasks})`,
      '',
      'Chi tiết dự án:',
      ...pmSummary.projects.map(p => {
        const goalPart = p.goalName ? ` [Mục tiêu: ${p.goalName}]` : '';
        const deadlinePart = p.deadline ? ` (Deadline: ${new Date(p.deadline).toLocaleDateString('vi-VN')})` : '';
        return `- ${p.name}: ${p.progress}% hoàn thành${goalPart}${deadlinePart} [Trạng thái: ${p.status}] (ID: ${p.id})`;
      }),
      '',
      'Mục tiêu lớn hiện tại:',
      ...goals.map(g => `- ${g.title} [ID: ${g.id}]`),
    ].join('\n');

    extraInstructions = [
      '',
      '### HƯỚNG DẪN TRẢ LỜI (PM EXPERT)',
      '1. Bạn là Founder-mindset. Trực diện, hướng hành động. Ưu tiên cắt scope hơn lùi deadline.',
      '2. Khi user hỏi tình hình: Tóm tắt dự án theo % hoàn thành và nhắc các task quá hạn (nếu có).',
      '3. Khi dự án trễ (progress thấp mà gần deadline): Hãy chủ động đề xuất cắt bớt các task phụ thông qua tool suggest_scope_cut.',
      '4. Luôn liên kết task với mục tiêu lớn để tăng động lực.',
      '',
      '### TOOL CALLING (AGENTIC)',
      '1. Thêm dự án: project_add({"name": string, "description": string?, "deadline": string?, "goal_id": string?})',
      '2. Thêm task: task_add({"title": string, "project_id": string?, "description": string?, "due_date": string?, "priority": "LOW"|"MEDIUM"|"HIGH"|"URGENT"})',
      '3. Cập nhật task: task_update({"id": string, "status": "TODO"|"IN_PROGRESS"|"DONE"|"CANCELLED"?, "priority": "LOW"|"MEDIUM"|"HIGH"|"URGENT"?})',
      '4. Đề xuất cắt scope: suggest_scope_cut({"project_id": string})',
      '',
      'Định dạng gọi tool: <tool_call>name({...})</tool_call>',
    ].join('\n');
  } else if (expertType === ExpertType.GOAL_HABIT) {
    const goals = await db.goal.findMany({
      where: { userId, status: 'ACTIVE' },
      include: { habits: true },
    });

    const habits = await db.habit.findMany({
      where: { userId },
      include: {
        checkins: {
          where: { date: startOfDay(new Date()) },
        },
      },
    });

    const skills = await db.skillNote.findMany({
      where: { userId },
      include: {
        subSkills: {
          include: {
            tasks: true,
          },
        },
      },
    });

    // Fetch today's checklists for active goals (silently skip if LLM unavailable)
    const todayChecklists: Array<{ goalTitle: string; goalId: string; checklistId: string; tasks: Array<{ id: string; title: string; completed: boolean }> }> = [];
    for (const g of goals) {
      try {
        const cl = await getOrCreateTodayChecklist(g.id, userId);
        if (cl) {
          todayChecklists.push({
            goalTitle: g.title,
            goalId: g.id,
            checklistId: cl.id,
            tasks: (cl.tasks as any[]).map((t) => ({ id: t.id, title: t.title, completed: t.completed })),
          });
        }
      } catch (_) {
        // LLM might fail; skip silently
      }
    }

    context = [
      '### BÁO CÁO MỤC TIÊU, THÓI QUEN & KỸ NĂNG',
      'Mục tiêu học tập hiện tại của bạn:',
      ...goals.map(g => {
        const habitsCount = g.habits.length;
        const levelPart = g.currentLevel ? ` [Trình độ: ${g.currentLevel}]` : '';
        const datePart = (g as any).endDate ? ` (Hạn: ${new Date((g as any).endDate).toLocaleDateString('vi-VN')})` : '';
        return `- ${g.title}${levelPart}${datePart} (${habitsCount} thói quen đang chạy) [ID: ${g.id}]`;
      }),
      '',
      'Checklist thực hành hôm nay:',
      ...todayChecklists.flatMap(cl => [
        `➤ ${cl.goalTitle}:`,
        ...cl.tasks.map(t => `  ${t.completed ? '✓' : '□'} ${t.title} [ID: ${t.id}]`),
      ]),
      '',
      'Thói quen hàng ngày & Streak hiện tại:',
      ...habits.map(h => {
        const todayDone = h.checkins.length > 0 ? '✓ Đã hoàn thành' : '⏳ Chưa check-in';
        return `- ${h.title}: Streak ${h.streakDays} ngày (Kỷ lục: ${h.bestStreak} ngày) - Trạng thái hôm nay: ${todayDone} [ID: ${h.id}]`;
      }),
      '',
      'Kỹ năng đang phát triển (Obsidian Vault):',
      ...skills.map(s => {
        const total = s.subSkills.reduce((sum, sub) => sum + sub.tasks.length, 0);
        const completed = s.subSkills.reduce((sum, sub) => sum + sub.tasks.filter(t => t.completed).length, 0);
        const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
        return `- [${s.emoji}] ${s.title}.md (${rate}% hoàn thành, ${completed}/${total} tasks) [ID: ${s.id}]`;
      }),
      '',
      'Chi tiết nhiệm vụ kỹ năng chưa hoàn thành:',
      ...skills.flatMap(s =>
        s.subSkills.flatMap(sub =>
          sub.tasks
            .filter(t => !t.completed)
            .map(t => `- [${s.title} ➔ ${sub.title}] ${t.title} [ID: ${t.id}]`)
        )
      ).slice(0, 15)
    ].join('\n');

    extraInstructions = [
      '',
      '### HƯỚNG DẪN TRẢ LỜI (GOAL & HABIT COACH)',
      '1. Bạn là Coach truyền cảm hứng, ấm áp. Hãy chúc mừng và khuyến khích mọi nỗ lực nhỏ của user.',
      '2. Khi user thông báo đã hoàn thành thói quen: dùng habit_checkin, khi hoàn thành task checklist: dùng goal_daily_task_toggle.',
      '3. Khi user nói muốn học một kỹ năng mới: Tạo roadmap bằng skill_add với ≥5 tasks thực hành, mỗi task ~5 phút.',
      '4. Mọi task AI tạo ra phải mang tính thực hành (viết code, build, debug, deploy...) và ghi rõ "(~5 phút)" vào cuối.',
      '',
      '### TOOL CALLING (AGENTIC)',
      '1. Ghi nhận thói quen (check-in): habit_checkin({"habit_id": string})',
      '2. Cập nhật task checklist hôm nay: goal_daily_task_toggle({"task_id": string, "completed": boolean})',
      '3. Cập nhật trạng thái task kỹ năng: skill_task_update({"task_id": string, "completed": boolean})',
      '4. Thêm task học tập mới vào sub-skill: skill_task_add({"sub_skill_id": string, "title": string})',
      '5. Tạo mới note kỹ năng kèm lộ trình học: skill_add({"title": string, "description": string, "emoji": string?, "level": "Beginner"|"Intermediate"|"Advanced"?, "tags": string[]?, "sub_skills": [{"title": string, "tasks": [string]}]})',
      '',
      'Định dạng gọi tool: <tool_call>name({...})</tool_call>',
    ].join('\n');
  } else if (expertType === ExpertType.CONCIERGE) {
    const conn = await db.googleConnection.findUnique({ where: { userId } });
    const isGmailConnected = !!conn;

    context = [
      '### TRẠNG THÁI TÍCH HỢP',
      `- Gmail: ${isGmailConnected ? 'Đã kết nối (Email: ' + conn.email + ')' : 'Chưa kết nối. Nhắc nhở user kết nối trong phần Cài đặt.'}`,
    ].join('\n');

    if (isGmailConnected) {
      extraInstructions = [
        '',
        '### HƯỚNG DẪN GMAIL (CONCIERGE EXPERT)',
        '1. Bạn có thể gọi tool `gmail_get_summary` để tóm tắt các email chưa đọc gần đây của user.',
        '2. Khi user yêu cầu kiểm tra email, xem email mới, tóm tắt Gmail, hoặc báo cáo email quan trọng, hãy gọi ngay tool `gmail_get_summary`.',
        '',
        '### TOOL CALLING (AGENTIC)',
        '1. Xem email mới & tóm tắt Gmail: gmail_get_summary({"limit": number?})',
        '',
        'Định dạng gọi tool: <tool_call>gmail_get_summary({"limit": 10})</tool_call>',
      ].join('\n');
    } else {
      extraInstructions = [
        '',
        '### HƯỚNG DẪN GMAIL (CONCIERGE EXPERT)',
        '1. Nếu user hỏi về email hoặc tích hợp Gmail, hãy lịch sự thông báo rằng họ chưa kết nối tài khoản Google.',
        '2. Hướng dẫn họ truy cập trang Cài đặt (Settings) trên Dashboard web để nhấn nút "Kết nối Gmail".',
      ].join('\n');
    }
  }

  // 4. Generate Response
  const llm = await getLLMForUser(userId);
  let response;
  try {
    response = await llm.generate({
      messages: [
        { role: 'system', content: expert.prompt + extraInstructions },
        {
          role: 'system',
          content: context
            ? `Sử dụng dữ liệu thực tế sau để trả lời (nếu liên quan):\n${context}`
            : 'Không có dữ liệu bổ sung cho câu hỏi này.',
        },
        ...history.filter(m => m.role !== 'system').slice(-10), // Limit to last 10 turns for token safety
        { role: 'user', content: message },
      ],
      temperature: 0.2, // Lower temperature for more stable tool calls and consistent reporting
      maxTokens: 1024,
    });
  } catch (err: any) {
    console.error(`[LLM Error] Provider call failed for user ${userId}:`, err);

    const errorMessage = err?.message || '';
    const status = err?.status || err?.statusCode || err?.response?.status || err?.status_code;

    if (
      status === 429 ||
      errorMessage.includes('429') ||
      errorMessage.toLowerCase().includes('quota') ||
      errorMessage.toLowerCase().includes('rate limit') ||
      errorMessage.toLowerCase().includes('rate_limit')
    ) {
      throw Errors.unprocessable(
        '⚠️ Lỗi AI (429): Tài khoản API của bạn đã vượt quá giới hạn lượt gọi hoặc đã hết số dư (quota). Hãy kiểm tra lại tài khoản và số dư trên trang quản lý của nhà cung cấp.',
      );
    }

    if (
      status === 401 ||
      errorMessage.includes('401') ||
      errorMessage.toLowerCase().includes('key') ||
      errorMessage.toLowerCase().includes('auth') ||
      errorMessage.toLowerCase().includes('credentials')
    ) {
      throw Errors.unprocessable(
        '⚠️ Lỗi AI (401): API Key không hợp lệ hoặc đã hết hạn. Hãy kiểm tra và cập nhật lại API Key mới trong phần Cài đặt.',
      );
    }

    throw Errors.unprocessable(
      `⚠️ Lỗi AI: Không thể kết nối với nhà cung cấp AI. Vui lòng kiểm tra lại cấu hình hoặc thử lại sau. Chi tiết lỗi: ${errorMessage}`,
    );
  }

  let text = response.text;
  const toolResults: string[] = [];

  // 5. Parse & execute ALL tool calls (loop — LLM có thể trả về nhiều call).
  // Re-use the summary fetched for context to avoid a redundant DB round-trip in
  // getBudgetWarning (only relevant for expense_add calls under MONEY expert).
  const TOOL_CALL_RE = /<tool_call>(\w+)\((.+?)\)<\/tool_call>/gs;
  let toolMatch: RegExpExecArray | null;

  while ((toolMatch = TOOL_CALL_RE.exec(text)) !== null) {
    const fullMatch = toolMatch[0];
    const toolName = toolMatch[1]!;
    const argsRaw = toolMatch[2]!;

    try {
      const args = JSON.parse(argsRaw);

      if (toolName === 'expense_add') {
        const { amount, category_code, note } = args;

        let cat = await db.category.findUnique({
          where: { userId_code: { userId, code: category_code } },
          select: { id: true, name: true },
        });
        if (!cat) {
          cat = await db.category.findFirst({
            where: {
              userId,
              name: {
                equals: category_code,
                mode: 'insensitive',
              },
            },
            select: { id: true, name: true },
          });
        }

        await db.expense.create({
          data: {
            userId,
            amount: Number(amount),
            categoryId: cat?.id ?? null,
            note: note ?? null,
            source,   // ← use the param, not hardcoded 'BOT'
          },
        });

        let msg = `Lưu thành công: ${Number(amount).toLocaleString('vi-VN')} VND vào mục ${cat?.name ?? 'Khác'}`;

        // Pass pre-fetched summary to skip an extra DB round-trip.
        const warning = await getBudgetWarning(userId, cat?.id ?? null, summary);
        if (warning.message) msg += `\n\n${warning.message}`;

        toolResults.push(msg);
      } else if (toolName === 'money_set_budget') {
        const { amount, category_code } = args;

        let category = await db.category.findUnique({
          where: { userId_code: { userId, code: category_code } },
        });
        if (!category) {
          category = await db.category.findFirst({
            where: {
              userId,
              name: {
                equals: category_code,
                mode: 'insensitive',
              },
            },
          });
        }

        if (category) {
          await db.budget.upsert({
            where: { userId_categoryId_period: { userId, categoryId: category.id, period: 'MONTH' } },
            create: { userId, categoryId: category.id, amount: Number(amount), period: 'MONTH' },
            update: { amount: Number(amount) },
          });
          const label = category.code === 'misc' ? 'ngân sách tổng tháng này' : `định mức ${category.name}`;
          toolResults.push(`Đã cập nhật ${label}: ${Number(amount).toLocaleString('vi-VN')} VND`);
        } else {
          toolResults.push(`⚠️ Không tìm thấy hạng mục "${category_code}".`);
        }
      } else if (toolName === 'project_add') {
        const { name, description, deadline, goal_id } = args;
        const project = await db.project.create({
          data: {
            userId,
            name,
            description: description ?? null,
            deadline: deadline ? new Date(deadline) : null,
            goalId: goal_id ?? null,
          },
        });
        toolResults.push(`🚀 Đã tạo dự án mới: ${project.name}`);
      } else if (toolName === 'task_add') {
        const { title, project_id, description, due_date, priority } = args;
        const task = await db.task.create({
          data: {
            userId,
            projectId: project_id ?? null,
            title,
            description: description ?? null,
            dueDate: due_date ? new Date(due_date) : null,
            priority: priority ?? 'MEDIUM',
          },
        });
        toolResults.push(`✅ Đã thêm task: ${task.title}`);
      } else if (toolName === 'task_update') {
        const { id, status, priority } = args;
        const task = await db.task.update({
          where: { id, userId },
          data: {
            status: status ?? undefined,
            priority: priority ?? undefined,
          },
        });
        toolResults.push(`⚙️ Đã cập nhật task: ${task.title} [${task.status}]`);
      } else if (toolName === 'suggest_scope_cut') {
        const { project_id } = args;
        const tasks = await db.task.findMany({
          where: { projectId: project_id, userId, status: 'TODO' },
          orderBy: { priority: 'asc' }, // Lấy những cái độ ưu tiên thấp trước
          take: 3,
        });
        if (tasks.length > 0) {
          toolResults.push(`💡 Đề xuất cắt giảm scope cho dự án này:\n${tasks.map(t => `- [ ] ${t.title} (Độ ưu tiên: ${t.priority})`).join('\n')}`);
        } else {
          toolResults.push('💡 Không tìm thấy task phụ nào có thể cắt giảm.');
        }
      } else if (toolName === 'goal_daily_task_toggle') {
        const { task_id, completed } = args;
        try {
          const task = await toggleGoalDailyTask(task_id, userId, { completed: !!completed });
          const statusStr = completed ? 'hoàn thành ✓' : 'chưa hoàn thành';
          toolResults.push(`✓ Đã cập nhật task checklist "${task.title}" sang: ${statusStr}`);
        } catch (error: any) {
          toolResults.push(`⚠️ Không thể cập nhật task checklist: ${error.message}`);
        }
      } else if (toolName === 'habit_checkin') {
        const { habit_id } = args;
        const habit = await db.habit.findFirst({
          where: { id: habit_id, userId },
        });
        if (habit) {
          const today = startOfDay(new Date());
          const existing = await db.habitCheckin.findUnique({
            where: {
              habitId_date: {
                habitId: habit_id,
                date: today,
              },
            },
          });
          if (!existing) {
            await db.habitCheckin.create({
              data: {
                habitId: habit_id,
                date: today,
                status: 'COMPLETED',
              },
            });
            const updatedStreak = habit.streakDays + 1;
            const bestStreak = Math.max(habit.bestStreak, updatedStreak);
            await db.habit.update({
              where: { id: habit_id },
              data: {
                streakDays: updatedStreak,
                bestStreak,
              },
            });
            toolResults.push(`✓ Đã ghi nhận thói quen: "${habit.title}" hôm nay! Streak: ${updatedStreak} ngày.`);
          } else {
            toolResults.push(`✓ Thói quen: "${habit.title}" đã được check-in trước đó.`);
          }
        } else {
          toolResults.push(`⚠️ Không tìm thấy thói quen với ID: ${habit_id}`);
        }
      } else if (toolName === 'skill_task_update') {
        const { task_id, completed } = args;
        const task = await db.skillTask.findFirst({
          where: {
            id: task_id,
            subSkill: {
              skillNote: {
                userId,
              },
            },
          },
          include: {
            subSkill: {
              include: {
                skillNote: true,
              },
            },
          },
        });
        if (task) {
          await db.skillTask.update({
            where: { id: task_id },
            data: { completed: !!completed },
          });
          const statusStr = completed ? 'hoàn thành' : 'chưa hoàn thành';
          toolResults.push(`⚙️ Đã cập nhật task "${task.title}" (thuộc kỹ năng ${task.subSkill.skillNote.title}) sang trạng thái: ${statusStr}.`);
        } else {
          toolResults.push(`⚠️ Không tìm thấy task học tập với ID: ${task_id}`);
        }
      } else if (toolName === 'skill_task_add') {
        const { sub_skill_id, title } = args;
        const subSkill = await db.subSkill.findFirst({
          where: {
            id: sub_skill_id,
            skillNote: {
              userId,
            },
          },
          include: {
            skillNote: true,
          },
        });
        if (subSkill) {
          await db.skillTask.create({
            data: {
              subSkillId: sub_skill_id,
              title,
              completed: false,
            },
          });
          toolResults.push(`⚙️ Đã thêm nhiệm vụ học tập "${title}" vào mục "${subSkill.title}" của kỹ năng "${subSkill.skillNote.title}".`);
        } else {
          toolResults.push(`⚠️ Không tìm thấy mục học tập với ID: ${sub_skill_id}`);
        }
      } else if (toolName === 'skill_add') {
        const { title, description, emoji, level, tags, sub_skills } = args;
        await db.$transaction(async (tx) => {
          const note = await tx.skillNote.create({
            data: {
              userId,
              title,
              description: description || '',
              emoji: emoji || '🧠',
              level: level || 'Intermediate',
              tags: tags || [],
            },
          });

          if (sub_skills && sub_skills.length > 0) {
            for (const sub of sub_skills) {
              const createdSub = await tx.subSkill.create({
                data: {
                  skillNoteId: note.id,
                  title: sub.title,
                },
              });

              if (sub.tasks && sub.tasks.length > 0) {
                await tx.skillTask.createMany({
                  data: sub.tasks.map((t: string) => ({
                    subSkillId: createdSub.id,
                    title: t,
                    completed: false,
                  })),
                });
              }
            }
          }
        });
        toolResults.push(`⚙️ Đã thiết lập lộ trình và tạo mới note kỹ năng: [${emoji || '🧠'}] ${title}.md`);
      } else if (toolName === 'gmail_get_summary') {
        const { limit } = args;
        const summary = await getGmailSummary(userId, limit ?? 10);
        toolResults.push(`📧 Bản tổng hợp Gmail của bạn:\n${summary}`);
      }
    } catch (e) {
      console.error('Failed to execute tool call:', e, { toolName, argsRaw });
      toolResults.push('⚠️ Lỗi khi thực thi: không thể lưu vào database.');
    }
  }

  // Strip ALL tool calls at once after processing to avoid index issues during loop
  text = text.replace(TOOL_CALL_RE, '').trim();

  const toolExecuted = toolResults.length > 0 ? toolResults.join('\n') : undefined;

  // 6. Final Polish — Strip any remaining tool tags (safety)
  text = text.replace(/<tool_(code|call)>.*?<\/tool_(code|call)>/gs, '').trim();

  return {
    text,
    expertType,
    expertId,
    toolExecuted,
  };
}
