import { ExpertType } from '@prisma/client';
import { getLLMForUser } from '../llm';
import { db } from '../db';
import { Errors } from '../http/error';
import { routeMessage } from './router';
import { getMonthlyFinancialSummary, getBudgetWarning } from './money';
import { createExpense } from './expense';
import { seedDefaultCategories } from './category';
import { getPmSummary } from './pm';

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
 * 1. Routes the message to an expert.
 * 2. Injects context based on the expert type.
 * 3. Generates response using the user's LLM.
 * 4. (Agentic) Parses and executes tool calls if present.
 */
export async function chatWithExpert(
  userId: string,
  message: string,
  source: 'WEB' | 'BOT' = 'BOT',
  history: ChatMessage[] = [],
): Promise<ChatResult> {
  // 1. Route message
  const { expertId, expertType } = await routeMessage(userId, message);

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

        const cat = await db.category.findUnique({
          where: { userId_code: { userId, code: category_code } },
          select: { id: true, name: true },
        });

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

        const category = await db.category.findUnique({
          where: { userId_code: { userId, code: category_code } },
        });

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
