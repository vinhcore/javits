import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { getLLM, getLLMForUser } from '@/lib/llm';
import { fail, ok } from '@/lib/http/response';
import { authenticateUser } from '@/lib/auth/context';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  message: z.string().trim().min(1).max(2000),
  systemInstruction: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    
    // Check if Composio is enabled
    if (process.env.COMPOSIO_API_KEY) {
      try {
        const user = await authenticateUser(req);
        // Dynamic import to avoid loading ai and composio if not needed
        const { runAgenticChat } = await import('@/lib/llm/agent');
        const text = await runAgenticChat(user.userId, body.systemInstruction, body.message);
        return ok(text);
      } catch (e: any) {
        console.error('[public/chat] Agentic chat error:', e);
        if (e.message?.includes('No LLM configured')) {
          return ok("Xin lỗi, hệ thống chưa được cấu hình API Key. Vui lòng thiết lập API key trong Cài đặt.");
        }
        // Fallback to basic chat if agent fails (or just return the error gracefully)
      }
    }
    
    let llm;
    try {
      const user = await authenticateUser(req);
      llm = await getLLMForUser(user.userId);
    } catch (authOrKeyError) {
      // If user is not logged in or hasn't configured a key, fallback to system LLM
      try {
        llm = getLLM();
      } catch (e: any) {
        if (e.message?.includes('matching API key is missing')) {
          return ok("Xin lỗi, hệ thống chưa được cấu hình API Key. Vui lòng thêm GEMINI_API_KEY vào file .env hoặc đăng nhập và thiết lập API key trong Cài đặt.");
        }
        throw e;
      }
    }

    
    const messages = [];
    if (body.systemInstruction) {
      messages.push({ role: 'system' as const, content: body.systemInstruction });
    }
    messages.push({ role: 'user' as const, content: body.message });

    let result;
    try {
      result = await llm.generate({
        messages,
        maxTokens: 500,
        temperature: 0.7,
      });
    } catch (e: any) {
      console.error('[public/chat] LLM generation error:', e);
      const errorMessage = e.message || String(e);
      if (errorMessage.includes('429') || errorMessage.toLowerCase().includes('quota') || errorMessage.toLowerCase().includes('rate limit')) {
        return ok("Hệ thống API đang bị quá tải hoặc hết hạn mức (Rate limit). Vui lòng thử lại sau hoặc kiểm tra lại gói dịch vụ API của bạn.");
      }
      return ok("Đã có lỗi xảy ra khi gọi mô hình ngôn ngữ. Vui lòng kiểm tra lại cấu hình API key hoặc kết nối mạng của bạn.");
    }

    return ok(result.text);
  } catch (error) {
    return fail(error);
  }
}

export async function GET(req: NextRequest) {
  try {
    let hasKey = false;
    try {
      const user = await authenticateUser(req);
      await getLLMForUser(user.userId);
      hasKey = true;
    } catch {
      try {
        getLLM();
        hasKey = true;
      } catch {}
    }
    return ok({ ready: hasKey });
  } catch (error) {
    return fail(error);
  }
}
