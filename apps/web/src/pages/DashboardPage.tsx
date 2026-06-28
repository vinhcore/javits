import { useAuthStore } from '@/shared/lib/auth-store';
import { Card, CardEyebrow, CardHeader, CardTitle } from '@/shared/ui/Card';
import { ConnectTelegram } from '@/features/telegram/ConnectTelegram';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { formatMoney } from '@/shared/lib/format';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { ChatBox } from '@/shared/ui/ChatBox';

interface MoneySummary {
  todayTotal: number;
  totalSpent: number;
  totalBudget: number;
}

// Giả lập dữ liệu cho biểu đồ (Mock data)
const MOCK_HEATMAP = Array.from({ length: 28 }).map(() => Math.random() > 0.4);
const MOCK_EXPENSES = [40, 70, 20, 90, 50, 10, 60]; // Phần trăm budget mỗi ngày
const FOCUS_PROGRESS = 66; // 66%

export function DashboardPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const greetingName = user?.name?.split(' ')[0] ?? 'friend';

  const money = useQuery({
    queryKey: ['money', 'summary'],
    queryFn: () => api.get<MoneySummary>('/api/v1/money/summary'),
  });

  return (
    <article className="space-y-12 pb-20 animate-in fade-in duration-700">
      {/* === Masthead & Quick Actions === */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-vermilion mb-4">
            <span className="pulse-dot" /> {t('dashboard.session_today', 'session · today')}
          </div>
          <h1 className="font-display font-semibold text-4xl leading-[1] tracking-tight mb-2 text-ink">
            Welcome back,&nbsp;<span className="gradient-text">{greetingName}</span>.
          </h1>
          <p className="font-sans text-sm text-ink-soft">
            Hệ thống Command Center đã sẵn sàng. Dưới đây là tiến độ hiện tại của bạn.
          </p>
        </div>

        {/* Quick Actions Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/expenses" className="px-5 py-2.5 rounded-full border border-moss/30 bg-moss/10 text-moss font-mono text-xs font-bold uppercase tracking-widest hover:bg-moss hover:text-slate-950 transition-all glow shadow-moss/20 hover:scale-105 active:scale-95 inline-block">
            + Log Expense
          </Link>
          <Link to="/experts/goal-habit" className="px-5 py-2.5 rounded-full border border-vermilion/30 bg-vermilion/10 text-vermilion font-mono text-xs font-bold uppercase tracking-widest hover:bg-vermilion hover:text-slate-950 transition-all glow shadow-vermilion/20 hover:scale-105 active:scale-95 inline-block">
            + Check Habit
          </Link>
          <Link to="/experts/pm" className="px-5 py-2.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 text-cyan-400 font-mono text-xs font-bold uppercase tracking-widest hover:bg-cyan-400 hover:text-slate-950 transition-all glow shadow-cyan-400/20 hover:scale-105 active:scale-95 inline-block">
            + Deep Focus
          </Link>
        </div>
      </header>

      {/* === Dashboard Graphs === */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* 1. Habit Heatmap (Streak) */}
        <Card className="flex flex-col h-full min-h-[300px]">
          <CardHeader>
            <CardEyebrow>Streak — 28 Days Activity</CardEyebrow>
          </CardHeader>
          <div className="flex-1 flex flex-col justify-center mt-4">
            <div className="flex items-end justify-between mb-6">
              <div>
                <CardTitle className="!text-4xl num text-ink leading-none">12 <span className="text-xl text-ink-soft italic font-display font-normal">days</span></CardTitle>
                <p className="text-xs text-vermilion mt-2 font-mono uppercase tracking-widest">Current Streak</p>
              </div>
              <div className="text-right">
                <div className="text-xl font-bold text-ink num">85%</div>
                <div className="text-[0.65rem] text-ink-soft font-mono uppercase tracking-widest">Consistency</div>
              </div>
            </div>
            
            {/* Github-style Grid */}
            <div className="grid grid-cols-7 gap-1.5 mt-auto bg-slate-950/50 p-4 rounded-xl border border-slate-800/50">
              {MOCK_HEATMAP.map((isActive, i) => (
                <div 
                  key={i} 
                  className={cn(
                    "aspect-square rounded-sm transition-all duration-500",
                    isActive ? "bg-vermilion shadow-[0_0_8px_rgba(239,68,68,0.6)]" : "bg-slate-800/50 hover:bg-slate-700"
                  )}
                  title={`Day ${i+1}`}
                />
              ))}
            </div>
            <div className="flex justify-between mt-3 text-[0.6rem] text-ink-faint font-mono uppercase tracking-widest px-1">
              <span>4 weeks ago</span>
              <span>Today</span>
            </div>
          </div>
        </Card>

        {/* 2. Ledger Bar Chart */}
        <Card className="flex flex-col h-full min-h-[300px]">
          <CardHeader>
            <CardEyebrow>Ledger — 7 Days Chart</CardEyebrow>
          </CardHeader>
          <div className="flex-1 flex flex-col justify-center mt-4">
            <div className="mb-8">
              <div className="num text-ink leading-none flex items-baseline gap-2">
                <span className="text-3xl">
                  {money.isLoading ? '...' : formatMoney(money.data?.totalSpent ?? 0)}
                </span>
                <span className="text-ink-soft text-sm">
                  / {money.isLoading ? '...' : formatMoney(money.data?.totalBudget ?? 0)}
                </span>
              </div>
            </div>

            {/* Simple Bar Chart */}
            <div className="flex items-end justify-between h-32 gap-3 border-b border-slate-800 pb-2 relative px-2">
              {/* Threshold line */}
              <div className="absolute w-full h-[1px] bg-vermilion/30 top-[30%] border-dashed border-b border-vermilion/50 z-0" />
              <div className="absolute top-[20%] right-0 text-[0.55rem] text-vermilion/70 font-mono uppercase">Budget Limit</div>
              
              {MOCK_EXPENSES.map((val, i) => (
                <div key={i} className="w-full flex flex-col justify-end items-center h-full group relative z-10 cursor-pointer">
                  <div className="absolute -top-8 bg-slate-800 text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none font-mono text-white shadow-lg">
                    {val}%
                  </div>
                  <div 
                    className={cn(
                      "w-full rounded-t-md transition-all duration-700 hover:opacity-80",
                      val > 70 ? "bg-vermilion shadow-[0_0_12px_rgba(239,68,68,0.5)]" : "bg-moss shadow-[0_0_12px_rgba(16,185,129,0.3)]"
                    )}
                    style={{ height: `${val}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-between mt-3 text-[0.6rem] text-ink-faint font-mono uppercase tracking-widest px-2">
              <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
            </div>
          </div>
        </Card>

        {/* 3. Focus Radial Chart */}
        <Card className="flex flex-col h-full min-h-[300px] items-center justify-center relative overflow-hidden group">
          <CardHeader className="absolute top-6 left-6 z-10">
            <CardEyebrow>Focus — Weekly Goal</CardEyebrow>
          </CardHeader>
          
          {/* Ambient Glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-cyan-400/10 rounded-full blur-2xl group-hover:bg-cyan-400/20 transition-all duration-700"></div>

          <div className="relative w-40 h-40 mt-8 flex items-center justify-center">
            {/* Background Circle */}
            <svg className="absolute inset-0 w-full h-full transform -rotate-90">
              <circle cx="80" cy="80" r="70" fill="none" stroke="currentColor" strokeWidth="6" className="text-slate-800/50" />
              {/* Progress Circle */}
              <circle 
                cx="80" 
                cy="80" 
                r="70" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="6" 
                strokeDasharray="440"
                strokeDashoffset={440 - (440 * FOCUS_PROGRESS) / 100}
                className="text-cyan-400 drop-shadow-[0_0_12px_rgba(34,211,238,0.8)] transition-all duration-1000 ease-out" 
                strokeLinecap="round"
              />
            </svg>
            <div className="text-center z-10">
              <div className="text-4xl font-bold text-white num">{FOCUS_PROGRESS}<span className="text-xl">%</span></div>
            </div>
          </div>
          
          <div className="mt-8 text-center w-full z-10 bg-slate-900/50 p-3 rounded-lg border border-slate-800">
            <p className="text-sm text-white font-bold tracking-wide">Ship the bot.</p>
            <p className="text-xs text-cyan-400 mt-1 font-mono uppercase tracking-widest">2 of 3 sessions</p>
          </div>
        </Card>

      </section>

      {/* === Expert Departments === */}
      <section className="space-y-4">
        <div className="flex items-center gap-4">
          <h2 className="font-display font-semibold text-xl text-ink uppercase tracking-widest text-[0.8rem]">Departments</h2>
          <div className="h-px flex-1 bg-gradient-to-r from-ink/10 to-transparent"></div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/experts/money" className="glass p-5 rounded-xl border border-moss/20 hover:bg-moss/10 transition-colors group flex flex-col justify-between min-h-[100px]">
            <h3 className="text-moss font-mono text-sm uppercase tracking-widest mb-1 group-hover:text-moss-400">Finance</h3>
            <p className="text-xs text-ink-soft">Money Agent</p>
          </Link>
          <Link to="/experts/goal-habit" className="glass p-5 rounded-xl border border-vermilion/20 hover:bg-vermilion/10 transition-colors group flex flex-col justify-between min-h-[100px]">
            <h3 className="text-vermilion font-mono text-sm uppercase tracking-widest mb-1 group-hover:text-vermilion-400">Habits</h3>
            <p className="text-xs text-ink-soft">Goal Coach</p>
          </Link>
          <Link to="/experts/pm" className="glass p-5 rounded-xl border border-cyan-400/20 hover:bg-cyan-400/10 transition-colors group flex flex-col justify-between min-h-[100px]">
            <h3 className="text-cyan-400 font-mono text-sm uppercase tracking-widest mb-1 group-hover:text-cyan-300">Projects</h3>
            <p className="text-xs text-ink-soft">PM Expert</p>
          </Link>
          <Link to="/experts/concierge" className="glass p-5 rounded-xl border border-purple-400/20 hover:bg-purple-400/10 transition-colors group flex flex-col justify-between min-h-[100px]">
            <h3 className="text-purple-400 font-mono text-sm uppercase tracking-widest mb-1 group-hover:text-purple-300">Concierge</h3>
            <p className="text-xs text-ink-soft">General Assistant</p>
          </Link>
        </div>
      </section>

      {/* === Bottom Tools === */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <ConnectTelegram />
        </div>
        <div className="lg:col-span-2 flex flex-col">
          {/* We replace the large ChatBox with a more streamlined Terminal view */}
          <div className="flex-1 glass rounded-2xl border-gradient p-1 flex flex-col min-h-[250px]">
            <ChatBox 
              title="Command Terminal"
              placeholder="Gõ lệnh /expense hoặc hỏi Javits..."
            />
          </div>
        </div>
      </section>

    </article>
  );
}
