import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { Card } from '@/shared/ui/Card';
import { cn } from '@/shared/lib/cn';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore, type AuthUser } from '@/shared/lib/auth-store';

const DAYS_OF_WEEK = [
  { value: 1, label: 'T2' },
  { value: 2, label: 'T3' },
  { value: 3, label: 'T4' },
  { value: 4, label: 'T5' },
  { value: 5, label: 'T6' },
  { value: 6, label: 'T7' },
  { value: 0, label: 'CN' },
];

const PRESETS = [
  { label: 'Họp giao ban', name: 'Họp giao ban', time: '08:00', days: [1, 2, 3, 4, 5] },
  { label: 'Tập thể dục', name: 'Tập thể dục', time: '17:30', days: [1, 3, 5] },
  { label: 'Đọc sách', name: 'Đọc sách', time: '21:30', days: [1, 2, 3, 4, 5, 6, 0] },
];

export function ReminderFormMiniPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [time, setTime] = useState('08:00');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const { user, setSession } = useAuthStore();

  useEffect(() => {
    if (startDate && endDate && endDate < startDate) {
      setEndDate(startDate);
    }
  }, [startDate, endDate]);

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
          queryClient.invalidateQueries({ queryKey: ['reminders'] });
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

  const handleClose = () => {
    // @ts-ignore
    window.Telegram?.WebApp?.close();
  };

  if (isAuthenticating) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-paper text-ink-soft">
        <span className="pulse-dot mb-4 h-3 w-3 bg-moss shadow-[0_0_15px_rgba(34,197,94,0.3)] animate-pulse" />
        <span className="font-mono text-[0.7rem] uppercase tracking-widest">
          Syncing Telegram...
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
            className="rounded-xl bg-moss py-4 font-mono text-[0.75rem] font-bold uppercase tracking-widest text-paper shadow-lg active:scale-95 transition-transform"
          >
            Quay lại Bot
          </button>
          <button 
            onClick={() => navigate('/login')}
            className="text-[0.65rem] font-mono uppercase tracking-widest text-ink-faint hover:text-ink transition-colors"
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
          className="rounded-xl bg-paper-3 border border-ink/10 px-8 py-3 font-mono text-[0.7rem] font-bold uppercase tracking-widest text-ink shadow-sm"
        >
          Đăng nhập thủ công
        </button>
      </div>
    );
  }

  const applyPreset = (preset: typeof PRESETS[0]) => {
    setName(preset.name);
    setTime(preset.time);
    setSelectedDays(preset.days);
  };

  const createMutation = useMutation({
    mutationFn: (vars: { name: string; time: string; daysOfWeek: number[]; startDate?: string; endDate?: string }) =>
      api.post('/api/v1/reminders', vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      const tg = (window as any).Telegram;
      if (tg?.WebApp) {
        tg.WebApp.showAlert('Đã lưu lịch nhắc nhở thành công!', () => {
          tg.WebApp.close();
        });
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedDays.length === 0) return;
    createMutation.mutate({ 
      name, 
      time, 
      daysOfWeek: selectedDays,
      startDate: startDate || undefined,
      endDate: endDate || undefined
    });
  };

  const toggleDay = (day: number) => {
    setSelectedDays(prev => 
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  return (
    <div className="min-h-screen bg-paper px-4 py-8 font-sans text-ink selection:bg-moss/20">
      <header className="mb-6 text-center">
        <div className="inline-flex items-center gap-2 font-mono text-[0.65rem] uppercase tracking-[0.2em] text-moss mb-2">
          <span className="pulse-dot" /> Concierge
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Thêm nhắc nhở
        </h1>
      </header>

      <div className="flex flex-wrap gap-2 mb-4 justify-center">
        {PRESETS.map((p, i) => (
          <button
            key={i} 
            type="button" 
            onClick={() => applyPreset(p)}
            className="rounded-full bg-moss/10 px-3 py-1.5 text-xs font-mono text-moss hover:bg-moss/20 active:scale-95 transition-all"
          >
            + {p.label}
          </button>
        ))}
      </div>

      <Card className="p-5 glass border-moss/20 bg-moss/5">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">
              Tên sự kiện
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Vd: Họp giao ban, Tập gym..."
              className="w-full rounded-xl border border-ink-faint/20 bg-paper px-4 py-3 text-lg outline-none transition-all focus:border-moss/50 focus:ring-2 focus:ring-moss/20"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">
              Thời gian
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-xl border border-ink-faint/20 bg-paper px-4 py-3 text-lg outline-none transition-all focus:border-moss/50 focus:ring-2 focus:ring-moss/20"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">
              Lặp lại vào
            </label>
            <div className="flex flex-wrap gap-2">
              {DAYS_OF_WEEK.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => toggleDay(day.value)}
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm font-medium transition-all duration-300 border",
                    selectedDays.includes(day.value) 
                      ? "bg-moss border-moss text-white shadow-sm" 
                      : "bg-paper border-ink-faint/30 text-ink-soft"
                  )}
                >
                  {day.label}
                </button>
              ))}
            </div>
            {selectedDays.length === 0 && (
              <p className="text-xs text-red-500 mt-1">Vui lòng chọn ít nhất một ngày.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">
                Bắt đầu từ (Tùy chọn)
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-ink-faint/20 bg-paper px-3 py-2 text-sm outline-none transition-all focus:border-moss/50 focus:ring-2 focus:ring-moss/20 text-ink-soft"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">
                Kết thúc vào (Tùy chọn)
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-ink-faint/20 bg-paper px-3 py-2 text-sm outline-none transition-all focus:border-moss/50 focus:ring-2 focus:ring-moss/20 text-ink-soft"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!name.trim() || selectedDays.length === 0 || createMutation.isPending}
            className="w-full rounded-xl bg-moss px-6 py-4 font-mono text-sm uppercase tracking-widest text-paper shadow-lg shadow-moss/20 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-moss/30 active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0"
          >
            {createMutation.isPending ? 'Đang lưu...' : 'Lưu nhắc nhở'}
          </button>
        </form>
      </Card>
    </div>
  );
}
