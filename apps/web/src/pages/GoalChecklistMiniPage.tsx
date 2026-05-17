import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { Card } from '@/shared/ui/Card';
import { cn } from '@/shared/lib/cn';
import { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';

interface Habit {
  id: string;
  title: string;
  description: string | null;
  cadence: 'DAILY' | 'WEEKLY' | 'CUSTOM';
  streakDays: number;
  todayCheckin: {
    status: 'COMPLETED' | 'FROZEN';
  } | null;
  goal?: {
    title: string;
  };
}

export function GoalChecklistMiniPage() {
  const queryClient = useQueryClient();
  const [justCompletedAll, setJustCompletedAll] = useState(false);

  const { data: habits, isLoading } = useQuery({
    queryKey: ['habits', 'daily'],
    queryFn: () => api.get<Habit[]>('/api/v1/habits'),
  });

  const checkinMutation = useMutation({
    mutationFn: (vars: { habitId: string; status: 'COMPLETED' | 'FROZEN' | null }) =>
      api.post('/api/v1/habits/checkin', vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['habits', 'daily'] });
    },
  });

  const handleToggle = (habitId: string, currentStatus: string | null) => {
    const newStatus = currentStatus === 'COMPLETED' ? null : 'COMPLETED';
    checkinMutation.mutate({ habitId, status: newStatus });
  };

  const handleFreeze = (habitId: string) => {
    checkinMutation.mutate({ habitId, status: 'FROZEN' });
  };

  // Check if all are completed
  useEffect(() => {
    if (habits && habits.length > 0) {
      const allDone = habits.every(h => h.todayCheckin?.status === 'COMPLETED');
      if (allDone && !justCompletedAll) {
        setJustCompletedAll(true);
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#22c55e', '#ef4444', '#f59e0b', '#3b82f6']
        });
      } else if (!allDone) {
        setJustCompletedAll(false);
      }
    }
  }, [habits, justCompletedAll]);

  if (isLoading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-paper text-ink-soft font-mono">
        <span className="pulse-dot mb-4" />
        <span className="text-[0.7rem] uppercase tracking-widest animate-pulse">Syncing Habits...</span>
      </div>
    );
  }

  const completedCount = habits?.filter(h => h.todayCheckin?.status === 'COMPLETED').length || 0;
  const totalCount = habits?.length || 0;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="min-h-screen bg-paper px-4 py-8 font-sans text-ink selection:bg-moss/20">
      <header className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 font-mono text-[0.65rem] uppercase tracking-[0.2em] text-moss mb-3">
          <span className="pulse-dot" /> Daily Reckoning
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Goal <span className="text-moss italic">&</span> Habit.
        </h1>
        <p className="mt-2 text-sm text-ink-soft italic font-serif">
          "Đừng đếm ngày, hãy làm cho mỗi ngày trở nên đáng đếm."
        </p>
      </header>

      {/* Progress Card */}
      <Card className="mb-8 glass border-moss/20 p-5 bg-moss/5">
        <div className="flex justify-between items-end mb-3">
          <div className="space-y-1">
            <span className="text-[0.65rem] font-mono uppercase tracking-wider text-ink-soft">Today's Progress</span>
            <div className="text-2xl font-bold font-display">
              {completedCount} / {totalCount}
            </div>
          </div>
          <span className="text-sm font-mono font-bold text-moss">{progressPct}%</span>
        </div>
        <div className="h-1.5 w-full bg-paper-2 rounded-full overflow-hidden">
          <div 
            className="h-full bg-moss transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(34,197,94,0.3)]"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </Card>

      {/* Checklist */}
      <div className="space-y-4">
        {totalCount === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-ink-faint rounded-xl">
            <p className="text-ink-soft font-serif italic">Chưa có thói quen nào được thiết lập.</p>
            <p className="text-[0.7rem] font-mono mt-2 uppercase tracking-tighter text-ink-faint">Add goals in dashboard to start.</p>
          </div>
        ) : (
          habits?.map((habit) => (
            <div 
              key={habit.id}
              className={cn(
                "group relative overflow-hidden rounded-xl border p-4 transition-all duration-300",
                habit.todayCheckin?.status === 'COMPLETED' 
                  ? "bg-moss/10 border-moss/30" 
                  : habit.todayCheckin?.status === 'FROZEN'
                  ? "bg-indigo-quiet/10 border-indigo-quiet/30"
                  : "bg-paper border-ink-faint/20 hover:border-moss/50"
              )}
            >
              <div className="flex items-start gap-4">
                <button 
                  onClick={() => handleToggle(habit.id, habit.todayCheckin?.status ?? null)}
                  className={cn(
                    "mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all duration-300",
                    habit.todayCheckin?.status === 'COMPLETED'
                      ? "bg-moss border-moss text-white scale-110"
                      : "border-ink-faint bg-transparent"
                  )}
                >
                  {habit.todayCheckin?.status === 'COMPLETED' && (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[0.6rem] uppercase tracking-wider text-ink-faint">
                      {habit.goal?.title || 'Personal'}
                    </span>
                    {habit.streakDays > 0 && (
                      <span className="text-[0.6rem] font-bold text-ochre bg-ochre/10 px-1.5 py-0.5 rounded uppercase">
                        🔥 {habit.streakDays}d
                      </span>
                    )}
                  </div>
                  <h3 className={cn(
                    "text-lg font-medium leading-tight transition-all",
                    habit.todayCheckin?.status === 'COMPLETED' && "text-ink-soft line-through opacity-70"
                  )}>
                    {habit.title}
                  </h3>
                  {habit.description && (
                    <p className="text-xs text-ink-soft line-clamp-2 italic">{habit.description}</p>
                  )}
                </div>

                {!habit.todayCheckin && (
                  <button 
                    onClick={() => handleFreeze(habit.id)}
                    className="mt-1 h-8 w-8 flex items-center justify-center rounded-full border border-ink-faint hover:bg-indigo-quiet/10 hover:border-indigo-quiet/50 transition-colors"
                    title="Freeze Streak"
                  >
                    ❄️
                  </button>
                )}
                
                {habit.todayCheckin?.status === 'FROZEN' && (
                  <div className="mt-1 flex items-center gap-1 text-[0.65rem] font-mono text-indigo-quiet font-bold uppercase">
                    Frozen ❄️
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <footer className="mt-12 text-center">
        <p className="text-[0.65rem] font-mono uppercase tracking-[0.3em] text-ink-faint">
          Javits · Goal & Habit Expert
        </p>
      </footer>
    </div>
  );
}
