import { useState, useRef, useEffect } from 'react';
import { cn } from '@/shared/lib/cn';
import { api } from '@/shared/lib/api';
import { Button } from './Button';
import { Card, CardHeader, CardEyebrow } from './Card';
import { useJavitsStore } from '@/shared/lib/javits-store';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  expertName?: string;
  timestamp: Date;
}

export function ChatBox({ 
  title = "Javits Assistant",
  placeholder = "Ask me anything...",
  expertType,
  onLoadingChange,
  className 
}: { 
  title?: string;
  placeholder?: string;
  expertType?: 'MONEY' | 'GOAL_HABIT' | 'PM' | 'CONCIERGE';
  onLoadingChange?: (loading: boolean) => void;
  className?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    let content = 'Chào bạn! Tôi có thể giúp gì cho bạn về tài chính, mục tiêu hay dự án hôm nay?';
    let expertName = 'Concierge';

    if (expertType === 'MONEY') {
      content = 'Chào bạn! Tôi là Trưởng phòng Tài chính (Money Agent). Tôi có thể giúp bạn kiểm tra chi tiêu, phân tích ngân sách hoặc tư vấn tài chính.';
      expertName = 'Money Agent';
    } else if (expertType === 'PM') {
      content = 'Chào bạn! Tôi là Trưởng phòng Dự án (PM Expert). Tôi có thể giúp bạn theo dõi dự án, lập kế hoạch hoặc quản lý tiến độ công việc.';
      expertName = 'PM Expert';
    } else if (expertType === 'GOAL_HABIT') {
      content = 'Chào bạn! Tôi là Huấn luyện viên Mục tiêu & Thói quen (Goal & Habit Coach). Hãy chia sẻ với tôi về các thói quen hoặc mục tiêu bạn đang theo đuổi.';
      expertName = 'Goal & Habit Coach';
    } else if (expertType === 'CONCIERGE') {
      content = 'Chào bạn! Tôi là Trợ lý Concierge. Tôi giúp bạn kết nối thông tin giữa các phòng ban trợ lý khác nhau.';
      expertName = 'Concierge Expert';
    }

    return [
      {
        id: 'welcome',
        role: 'assistant',
        content,
        expertName,
        timestamp: new Date(),
      },
    ];
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const setIsThinking = useJavitsStore((s) => s.setIsThinking);

  useEffect(() => {
    setIsThinking(isLoading);
    onLoadingChange?.(isLoading);
  }, [isLoading, onLoadingChange, setIsThinking]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Map existing messages to history format for API
      const history = messages
        .filter(m => m.id !== 'welcome') // Skip initial greeting from history
        .map(m => ({
          role: m.role,
          content: m.content
        }));

      const res = await api.post<{ 
        text: string; 
        expertType: string;
        expertId: string;
        toolExecuted?: string;
      }>('/api/v1/chat', { 
        message: userMsg.content,
        history: history,
        expertType: expertType
      });

      const EXPERT_NAMES: Record<string, string> = {
        MONEY: 'Money Agent',
        GOAL_HABIT: 'Goal & Habit Coach',
        PM: 'PM Expert',
        CONCIERGE: 'Concierge Expert',
        CUSTOM: 'Custom Agent',
      };

      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: res.text,
        expertName: EXPERT_NAMES[res.expertType] || res.expertType,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: 'err-' + Date.now(),
        role: 'assistant',
        content: `⚠️ Lỗi: ${err.message || 'Không thể kết nối với AI. Hãy kiểm tra API Key.'}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className={cn("flex flex-col h-[500px] !p-0 overflow-hidden border-vermilion/10", className)}>
      <CardHeader className="px-6 py-4 border-b border-[oklch(1_0_0_/_0.05)] bg-[oklch(1_0_0_/_0.01)]">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-moss animate-pulse" />
          <CardEyebrow className="!mb-0 text-ink">{title}</CardEyebrow>
        </div>
      </CardHeader>

      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide"
      >
        {messages.map((msg) => (
          <div 
            key={msg.id}
            className={cn(
              "flex flex-col max-w-[85%]",
              msg.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
            )}
          >
            {msg.expertName && msg.role === 'assistant' && (
              <span className="font-mono text-[0.6rem] uppercase tracking-widest text-vermilion mb-1 ml-1">
                {msg.expertName}
              </span>
            )}
            <div className={cn(
              "px-4 py-3 rounded-2xl text-[0.95rem] leading-relaxed shadow-sm",
              msg.role === 'user' 
                ? "bg-ink text-paper rounded-tr-none" 
                : "bg-paper-2 text-ink-2 border border-[oklch(1_0_0_/_0.05)] rounded-tl-none"
            )}>
              {msg.content}
            </div>
            <span className="mt-1 font-mono text-[0.65rem] text-ink-soft opacity-50 px-1">
              {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        ))}
        {isLoading && (
          <div className="flex flex-col items-start max-w-[85%] mr-auto">
            <div className="bg-paper-2 px-4 py-3 rounded-2xl rounded-tl-none border border-[oklch(1_0_0_/_0.05)]">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-ink-soft rounded-full animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 bg-ink-soft rounded-full animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 bg-ink-soft rounded-full animate-bounce" />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-[oklch(1_0_0_/_0.01)] border-t border-[oklch(1_0_0_/_0.05)]">
        <form 
          className="flex gap-2"
          onSubmit={(e) => { e.preventDefault(); handleSend(); }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={placeholder}
            className="flex-1 bg-paper-3 border border-ink/5 rounded-xl px-4 py-2 text-[0.9rem] focus:outline-none focus:border-vermilion/30 transition-colors"
          />
          <Button 
            variant="seal" 
            size="sm" 
            className="!rounded-xl px-5"
            disabled={isLoading || !input.trim()}
          >
            Gửi
          </Button>
        </form>
      </div>
    </Card>
  );
}
