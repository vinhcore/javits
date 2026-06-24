import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { Card } from '@/shared/ui/Card';
import { cn } from '@/shared/lib/cn';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore, type AuthUser } from '@/shared/lib/auth-store';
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

interface Goal {
  id: string;
  title: string;
  status: 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
}

interface GoalDailyTask {
  id: string;
  checklistId: string;
  title: string;
  durationMinutes: number;
  completed: boolean;
  type: string;
  quizData?: {
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    vocabMeaning: string;
  };
  userAnswer?: string;
  userReason?: string;
  isCorrect?: boolean;
}

interface GoalDailyChecklist {
  id: string;
  goalId: string;
  userId: string;
  date: string;
  tasks: GoalDailyTask[];
}

export function GoalChecklistMiniPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'habits' | 'practice'>('habits');
  const [justCompletedAll, setJustCompletedAll] = useState(false);
  const [justCompletedAllPractice, setJustCompletedAllPractice] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const { user, setSession } = useAuthStore();

  // Query 1: Habits list
  const { data: habits, isLoading: habitsLoading } = useQuery({
    queryKey: ['habits', 'daily'],
    queryFn: () => api.get<Habit[]>('/api/v1/habits'),
    enabled: !!user && !isAuthenticating,
  });

  // Query 2: Goals list
  const { data: goals, isLoading: goalsLoading } = useQuery({
    queryKey: ['goals'],
    queryFn: () => api.get<Goal[]>('/api/v1/goals'),
    enabled: !!user && !isAuthenticating,
  });

  const activeGoal = goals?.find(g => g.status === 'ACTIVE') || null;

  // Query 3: Today's checklist of active goal
  const { data: todayChecklist, isLoading: checklistLoading } = useQuery({
    queryKey: ['goal-checklist', activeGoal?.id],
    queryFn: () => api.get<GoalDailyChecklist>(`/api/v1/goals/${activeGoal!.id}/checklist`),
    enabled: !!activeGoal && !isAuthenticating,
  });

  // Mutation 1: Habit checkin
  const checkinMutation = useMutation({
    mutationFn: (vars: { habitId: string; status: 'COMPLETED' | 'FROZEN' | null }) =>
      api.post('/api/v1/habits/checkin', vars),
    onMutate: async (newHabitCheckin) => {
      await queryClient.cancelQueries({ queryKey: ['habits', 'daily'] });
      const previousHabits = queryClient.getQueryData<Habit[]>(['habits', 'daily']);
      if (previousHabits) {
        queryClient.setQueryData<Habit[]>(
          ['habits', 'daily'],
          previousHabits.map((h) => {
            if (h.id === newHabitCheckin.habitId) {
              return {
                ...h,
                todayCheckin: newHabitCheckin.status
                  ? { status: newHabitCheckin.status }
                  : null,
              };
            }
            return h;
          })
        );
      }
      return { previousHabits };
    },
    onError: (_err, _newHabitCheckin, context) => {
      if (context?.previousHabits) {
        queryClient.setQueryData(['habits', 'daily'], context.previousHabits);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['habits', 'daily'] });
    },
  });

  // Mutation 2: Practice checklist task toggle
  const toggleChecklistTask = useMutation({
    mutationFn: (payload: { taskId: string; completed?: boolean; userAnswer?: string; userReason?: string }) =>
      api.patch(`/api/v1/goals/tasks/${payload.taskId}`, payload),
    onMutate: async (updatedTask) => {
      await queryClient.cancelQueries({ queryKey: ['goal-checklist', activeGoal?.id] });
      const previousChecklist = queryClient.getQueryData<GoalDailyChecklist>([
        'goal-checklist',
        activeGoal?.id,
      ]);
      if (previousChecklist) {
        queryClient.setQueryData<GoalDailyChecklist>(
          ['goal-checklist', activeGoal?.id],
          {
            ...previousChecklist,
            tasks: previousChecklist.tasks.map((t) => {
              if (t.id === updatedTask.taskId) {
                return { 
                  ...t, 
                  completed: updatedTask.completed !== undefined ? updatedTask.completed : t.completed,
                  userAnswer: updatedTask.userAnswer,
                  userReason: updatedTask.userReason,
                  // We simulate isCorrect locally if we have the data
                  isCorrect: updatedTask.userAnswer && t.quizData ? updatedTask.userAnswer === t.quizData.correctAnswer : t.isCorrect
                };
              }
              return t;
            }),
          }
        );
      }
      return { previousChecklist };
    },
    onError: (_err, _updatedTask, context) => {
      if (context?.previousChecklist) {
        queryClient.setQueryData(['goal-checklist', activeGoal?.id], context.previousChecklist);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['goal-checklist', activeGoal?.id] });
    },
  });

  // Mutation 3: Force-regenerate practice checklist
  const regenerateChecklist = useMutation({
    mutationFn: () => api.post<GoalDailyChecklist>(`/api/v1/goals/${activeGoal!.id}/checklist`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goal-checklist', activeGoal?.id] });
    },
  });

  const handleToggle = (habitId: string, currentStatus: string | null) => {
    const newStatus = currentStatus === 'COMPLETED' ? null : 'COMPLETED';
    checkinMutation.mutate({ habitId, status: newStatus });
  };

  const handleFreeze = (habitId: string) => {
    checkinMutation.mutate({ habitId, status: 'FROZEN' });
  };

  // Telegram Auto-login logic
  useEffect(() => {
    // @ts-ignore
    const tg = window.Telegram?.WebApp;
    const initData = tg?.initData;
    
    if (initData && !isAuthenticating && !user) {
      const attemptAutoLogin = async () => {
        try {
          setIsAuthenticating(true);
          setAuthError(null);
          const session = await api.post<{ access: string; refresh: string; user: AuthUser }>(
            '/api/v1/auth/telegram',
            { initData }
          );
          
          setSession(session.user, session.access, session.refresh);
          queryClient.invalidateQueries({ queryKey: ['habits', 'daily'] });
          queryClient.invalidateQueries({ queryKey: ['goals'] });
        } catch (err: any) {
          console.error('Telegram auto-login failed:', err);
          if (err.status === 404) {
            setAuthError('unlinked');
          } else {
            setAuthError('failed');
          }
        } finally {
          setIsAuthenticating(false);
        }
      };

      attemptAutoLogin();
    }
  }, [user]); 

  // Fallback redirect ONLY if no Telegram environment at all
  useEffect(() => {
    // @ts-ignore
    const hasTg = !!window.Telegram?.WebApp?.initData;
    if (!user && !hasTg && !isAuthenticating && !authError) {
      navigate('/login');
    }
  }, [user, isAuthenticating, navigate, authError]);

  // Check if all habits are completed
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

  // Check if all practice tasks are completed
  useEffect(() => {
    if (todayChecklist && todayChecklist.tasks && todayChecklist.tasks.length > 0) {
      const allDone = todayChecklist.tasks.every(t => t.completed);
      if (allDone && !justCompletedAllPractice) {
        setJustCompletedAllPractice(true);
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#3b82f6', '#10b981', '#f59e0b', '#ec4899']
        });
      } else if (!allDone) {
        setJustCompletedAllPractice(false);
      }
    }
  }, [todayChecklist, justCompletedAllPractice]);

  const handleClose = () => {
    // @ts-ignore
    window.Telegram?.WebApp?.close();
  };

  const isAnyLoading = habitsLoading || goalsLoading || (!!activeGoal && checklistLoading) || isAuthenticating;

  if (isAnyLoading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-paper text-ink-soft font-mono">
        <span className="pulse-dot mb-4 h-3 w-3 bg-moss shadow-[0_0_15px_rgba(34,197,94,0.3)] animate-pulse" />
        <span className="text-[0.7rem] uppercase tracking-widest">
          {isAuthenticating ? 'Syncing Telegram...' : 'Syncing Data...'}
        </span>
      </div>
    );
  }

  if (authError === 'unlinked' || (!user && !isAuthenticating)) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-paper px-8 text-center">
        <span className="mb-6 text-5xl">🔗</span>
        <h2 className="mb-3 font-display text-xl font-bold uppercase tracking-tight text-ink">Chưa kết nối tài khoản</h2>
        <p className="mb-8 text-sm leading-relaxed text-ink-soft">
          Telegram của bạn chưa được liên kết với Javits. Hãy quay lại Bot và thực hiện lệnh <code className="bg-paper-3 px-1.5 py-0.5 rounded text-moss">/start</code> để bắt đầu.
        </p>
        <div className="flex flex-col gap-3 w-full max-w-[240px]">
          <button 
            onClick={handleClose}
            className="rounded-xl bg-moss py-4 font-mono text-[0.75rem] font-bold uppercase tracking-widest text-paper shadow-lg active:scale-95 transition-transform cursor-pointer"
          >
            Quay lại Bot
          </button>
          <button 
            onClick={() => navigate('/login')}
            className="text-[0.65rem] font-mono uppercase tracking-widest text-ink-faint hover:text-ink transition-colors cursor-pointer"
          >
            Hoặc đăng nhập thủ công
          </button>
        </div>
      </div>
    );
  }

  if (authError === 'failed') {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-paper px-8 text-center">
        <span className="mb-4 text-4xl">⚠️</span>
        <h2 className="mb-2 font-display text-lg font-bold">Lỗi xác thực</h2>
        <p className="mb-6 text-sm text-ink-soft">Không thể tự động đăng nhập qua Telegram. Thử lại sau hoặc đăng nhập thủ công.</p>
        <button 
          onClick={() => navigate('/login')}
          className="rounded-xl bg-paper-3 border border-ink/10 px-8 py-3 font-mono text-[0.7rem] font-bold uppercase tracking-widest text-ink shadow-sm cursor-pointer"
        >
          Đăng nhập thủ công
        </button>
      </div>
    );
  }

  // Calculate progress statistics
  const completedHabitsCount = habits?.filter(h => h.todayCheckin?.status === 'COMPLETED').length || 0;
  const totalHabitsCount = habits?.length || 0;
  const habitsProgressPct = totalHabitsCount > 0 ? Math.round((completedHabitsCount / totalHabitsCount) * 100) : 0;

  const completedPracticeCount = todayChecklist?.tasks?.filter(t => t.completed).length || 0;
  const totalPracticeCount = todayChecklist?.tasks?.length || 0;
  const practiceProgressPct = totalPracticeCount > 0 ? Math.round((completedPracticeCount / totalPracticeCount) * 100) : 0;

  const isPracticeTab = activeTab === 'practice';
  const progressPct = isPracticeTab ? practiceProgressPct : habitsProgressPct;
  const completedCount = isPracticeTab ? completedPracticeCount : completedHabitsCount;
  const totalCount = isPracticeTab ? totalPracticeCount : totalHabitsCount;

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

      {/* Tab Switcher */}
      <div className="flex p-1 bg-paper-2/60 border border-ink-faint/10 rounded-xl mb-6 glass">
        <button
          onClick={() => setActiveTab('habits')}
          className={cn(
            "flex-1 py-2.5 text-center rounded-lg font-mono text-[0.7rem] font-bold uppercase tracking-wider transition-all cursor-pointer",
            activeTab === 'habits'
              ? "bg-moss text-paper shadow-md scale-[1.02]"
              : "text-ink-soft hover:text-ink"
          )}
        >
          📋 Nhiệm vụ
        </button>
        <button
          onClick={() => setActiveTab('practice')}
          className={cn(
            "flex-1 py-2.5 text-center rounded-lg font-mono text-[0.7rem] font-bold uppercase tracking-wider transition-all cursor-pointer",
            activeTab === 'practice'
              ? "bg-moss text-paper shadow-md scale-[1.02]"
              : "text-ink-soft hover:text-ink"
          )}
        >
          ⚡ Task Today
        </button>
      </div>

      {/* Progress Card */}
      <Card className="mb-6 glass border-moss/20 p-5 bg-moss/5">
        <div className="flex justify-between items-end mb-3">
          <div className="space-y-1">
            <span className="text-[0.65rem] font-mono uppercase tracking-wider text-ink-soft">
              {isPracticeTab ? "Practice Progress" : "Today's Progress"}
            </span>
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

      {/* Checklist Content */}
      <div className="space-y-4">
        {activeTab === 'habits' ? (
          /* HABITS CHECKLIST */
          totalHabitsCount === 0 ? (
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
                      "mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all duration-300 cursor-pointer",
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
                      className="mt-1 h-8 w-8 flex items-center justify-center rounded-full border border-ink-faint hover:bg-indigo-quiet/10 hover:border-indigo-quiet/50 transition-colors cursor-pointer"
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
          )
        ) : (
          /* PRACTICE TASKS CHECKLIST */
          !activeGoal ? (
            <div className="text-center py-12 border-2 border-dashed border-ink-faint rounded-xl">
              <p className="text-ink-soft font-serif italic">Chưa có mục tiêu học tập đang hoạt động.</p>
              <p className="text-[0.7rem] font-mono mt-2 uppercase tracking-tighter text-ink-faint">Hãy tạo mục tiêu mới trên Dashboard web.</p>
            </div>
          ) : !todayChecklist || todayChecklist.tasks.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-ink-faint rounded-xl space-y-4">
              <p className="text-ink-soft font-serif italic">Chưa có checklist thực hành hôm nay cho mục tiêu của bạn.</p>
              <button
                onClick={() => regenerateChecklist.mutate()}
                disabled={regenerateChecklist.isPending}
                className="rounded-xl bg-moss px-6 py-3 font-mono text-[0.7rem] font-bold uppercase tracking-widest text-paper shadow-md active:scale-95 transition-transform cursor-pointer"
              >
                {regenerateChecklist.isPending ? '⏳ Đang tạo...' : '⚡ Tạo Checklist'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between px-2">
                <span className="font-mono text-[0.65rem] uppercase tracking-wider text-moss font-semibold">
                  🎯 {activeGoal.title}
                </span>
                <button
                  onClick={() => regenerateChecklist.mutate()}
                  disabled={regenerateChecklist.isPending}
                  className="text-[0.6rem] font-mono uppercase tracking-wider text-ink-soft hover:text-moss border border-ink-faint/20 hover:border-moss/50 px-2.5 py-1.5 rounded-lg transition-all disabled:opacity-40 cursor-pointer"
                >
                  {regenerateChecklist.isPending ? '⟳ Generating...' : '⟳ New Tasks'}
                </button>
              </div>

              <div className="space-y-3">
                {todayChecklist.tasks.map((task) => {
                  if (task.type === 'QUIZ') {
                    return (
                      <QuizTaskCard 
                        key={task.id} 
                        task={task} 
                        onToggle={(payload) => toggleChecklistTask.mutate({ taskId: task.id, ...payload })}
                        isPending={toggleChecklistTask.isPending}
                      />
                    );
                  }
                  
                  return (
                  <div
                    key={task.id}
                    className={cn(
                      "group relative overflow-hidden rounded-xl border p-4 transition-all duration-300",
                      task.completed 
                        ? "bg-moss/10 border-moss/30" 
                        : "bg-paper border-ink-faint/20 hover:border-moss/50"
                    )}
                  >
                    <div className="flex items-start gap-4">
                      <button
                        onClick={() => toggleChecklistTask.mutate({ taskId: task.id, completed: !task.completed })}
                        className={cn(
                          "mt-0.5 w-6 h-6 rounded-lg border flex-shrink-0 flex items-center justify-center transition-all duration-300 cursor-pointer",
                          task.completed
                            ? "bg-moss border-moss text-white scale-110"
                            : "border-ink-faint bg-transparent"
                        )}
                      >
                        {task.completed && (
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                      
                      <div className="flex-1 min-w-0">
                        <span className={cn(
                          "font-sans text-[0.95rem] leading-snug transition-all block",
                          task.completed ? "line-through text-ink-soft opacity-70" : "text-ink font-medium"
                        )}>
                          {task.title}
                        </span>
                      </div>
                      
                      <span className="flex-shrink-0 font-mono text-[0.62rem] text-moss/70 bg-moss/5 px-2 py-0.5 rounded-full border border-moss/20">
                        ~{task.durationMinutes}m
                      </span>
                    </div>
                  </div>
                );
                })}
              </div>
            </div>
          )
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

function QuizTaskCard({ 
  task, 
  onToggle, 
  isPending 
}: { 
  task: GoalDailyTask; 
  onToggle: (payload: any) => void;
  isPending: boolean;
}) {
  const [selectedOption, setSelectedOption] = useState<string>(task.userAnswer || '');
  const [reason, setReason] = useState<string>(task.userReason || '');

  const qData = task.quizData;
  if (!qData) return null;

  const isSubmitted = task.completed;
  const isCorrect = task.isCorrect;

  const handleSubmit = () => {
    if (!selectedOption) return;
    onToggle({ completed: true, userAnswer: selectedOption, userReason: reason });
  };

  return (
    <div className={cn(
      "relative overflow-hidden rounded-xl border p-4 transition-all duration-300",
      isSubmitted 
        ? (isCorrect ? "bg-moss/10 border-moss/30" : "bg-red-500/10 border-red-500/30") 
        : "bg-paper border-ink-faint/20 hover:border-moss/50"
    )}>
      <div className="flex flex-col gap-3">
        <div className="flex justify-between items-start">
          <span className="font-mono text-[0.65rem] uppercase tracking-wider text-moss font-semibold">
            {task.title}
          </span>
          {isSubmitted && (
            <span className={cn(
              "font-mono text-[0.65rem] font-bold px-2 py-0.5 rounded-full",
              isCorrect ? "bg-moss text-white" : "bg-red-500 text-white"
            )}>
              {isCorrect ? 'CHÍNH XÁC' : 'SAI'}
            </span>
          )}
        </div>
        
        <p className="font-sans text-[0.95rem] font-medium leading-relaxed text-ink">
          {qData.question}
        </p>

        <div className="space-y-2 mt-2">
          {qData.options.map((opt, idx) => {
            const isSelected = selectedOption === opt;
            const isCorrectOption = opt === qData.correctAnswer;
            
            let btnClass = "border-ink-faint/20 text-ink hover:border-moss/50 hover:bg-moss/5";
            if (isSubmitted) {
              if (isCorrectOption) {
                btnClass = "border-moss bg-moss/20 text-moss font-bold";
              } else if (isSelected && !isCorrectOption) {
                btnClass = "border-red-500 bg-red-500/20 text-red-500 line-through opacity-70";
              } else {
                btnClass = "border-ink-faint/20 text-ink-soft opacity-50";
              }
            } else if (isSelected) {
              btnClass = "border-moss bg-moss/10 text-moss font-bold";
            }

            return (
              <button
                key={idx}
                onClick={() => !isSubmitted && setSelectedOption(opt)}
                disabled={isSubmitted || isPending}
                className={cn(
                  "w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-all cursor-pointer",
                  btnClass
                )}
              >
                {String.fromCharCode(65 + idx)}. {opt}
              </button>
            );
          })}
        </div>

        {!isSubmitted && (
          <div className="mt-2 space-y-3">
            <input
              type="text"
              placeholder="Giải thích lý do chọn đáp án này..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-paper-2 border border-ink-faint/30 rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:border-moss/50"
            />
            <button
              onClick={handleSubmit}
              disabled={!selectedOption || isPending}
              className="w-full rounded-lg bg-moss py-2.5 font-mono text-[0.75rem] font-bold uppercase tracking-widest text-paper shadow-md active:scale-95 transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? 'Đang gửi...' : 'Gửi Đáp Án'}
            </button>
          </div>
        )}

        {isSubmitted && (
          <div className="mt-4 pt-4 border-t border-ink-faint/20 space-y-3">
            <div>
              <span className="block text-[0.65rem] font-mono uppercase tracking-wider text-ink-soft mb-1">
                Lý do của bạn:
              </span>
              <p className="text-sm italic text-ink">{task.userReason || 'Không có lý do.'}</p>
            </div>
            
            <div className="bg-moss/10 p-3 rounded-lg border border-moss/20">
              <span className="block text-[0.65rem] font-mono uppercase tracking-wider text-moss font-bold mb-1">
                Giải thích:
              </span>
              <p className="text-sm text-ink-soft">{qData.explanation}</p>
            </div>

            <div className="bg-ochre/10 p-3 rounded-lg border border-ochre/20">
              <span className="block text-[0.65rem] font-mono uppercase tracking-wider text-ochre font-bold mb-1">
                Từ vựng / Ghi chú:
              </span>
              <p className="text-sm text-ink-soft">{qData.vocabMeaning}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
