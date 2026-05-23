import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { Card } from '@/shared/ui/Card';
import { cn } from '@/shared/lib/cn';
import { useState, useEffect } from 'react';

interface Reminder {
  id: string;
  name: string;
  time: string;
  daysOfWeek: number[];
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
}

const DAYS_MAP: Record<number, string> = {
  1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7', 0: 'CN',
};

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0];

const PRESETS = [
  { label: 'Họp giao ban', name: 'Họp giao ban', time: '08:00', days: [1, 2, 3, 4, 5] },
  { label: 'Tập thể dục', name: 'Tập thể dục', time: '17:30', days: [1, 3, 5] },
  { label: 'Đọc sách', name: 'Đọc sách', time: '21:30', days: [1, 2, 3, 4, 5, 6, 0] },
];

export function RemindersPage() {
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [time, setTime] = useState('08:00');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data, isLoading } = useQuery<{ reminders: Reminder[] }>({
    queryKey: ['reminders'],
    queryFn: () => api.get('/api/v1/reminders'),
  });

  const reminders = data?.reminders || [];

  const resetForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setName('');
    setTime('08:00');
    setSelectedDays([]);
    setStartDate('');
    setEndDate('');
  };

  const handleEdit = (r: Reminder) => {
    setEditingId(r.id);
    setName(r.name);
    setTime(r.time);
    setSelectedDays(r.daysOfWeek);
    setStartDate(r.startDate ? new Date(r.startDate).toISOString().split('T')[0] || '' : '');
    setEndDate(r.endDate ? new Date(r.endDate).toISOString().split('T')[0] || '' : '');
    setIsAdding(true);
  };

  const applyPreset = (preset: typeof PRESETS[0]) => {
    setName(preset.name);
    setTime(preset.time);
    setSelectedDays(preset.days);
  };

  useEffect(() => {
    if (startDate && endDate && endDate < startDate) {
      setEndDate(startDate);
    }
  }, [startDate, endDate]);

  const saveMutation = useMutation({
    mutationFn: (vars: { id?: string; name: string; time: string; daysOfWeek: number[]; startDate?: string; endDate?: string }) => {
      const payload = { ...vars };
      delete payload.id;
      return vars.id 
        ? api.patch(`/api/v1/reminders/${vars.id}`, payload)
        : api.post('/api/v1/reminders', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      resetForm();
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (vars: { id: string; isActive: boolean }) =>
      api.patch(`/api/v1/reminders/${vars.id}`, { isActive: vars.isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/reminders/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders'] }),
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedDays.length === 0) return;
    saveMutation.mutate({ 
      id: editingId || undefined,
      name, time, daysOfWeek: selectedDays,
      startDate: startDate || undefined,
      endDate: endDate || undefined
    });
  };

  const toggleDay = (day: number) => {
    setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  return (
    <div className="space-y-10">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display font-semibold tracking-tight text-ink">Reminders.</h1>
          <p className="mt-2 font-mono text-[0.8rem] text-ink-soft uppercase tracking-wider">
            Concierge Schedule
          </p>
        </div>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="rounded-[var(--radius-sm)] bg-ink px-4 py-2 font-mono text-[0.7rem] uppercase tracking-wider text-paper transition-all hover:bg-ink-soft"
          >
            + New Reminder
          </button>
        )}
      </header>

      {isAdding && (
        <Card className="p-6 border-ink-faint/20 bg-paper shadow-sm">
          <form onSubmit={handleAddSubmit} className="space-y-6">
            <div className="flex justify-between items-center border-b border-ink/5 pb-4">
              <h2 className="font-mono text-[0.8rem] uppercase tracking-wider text-ink">
                {editingId ? 'Edit Reminder' : 'Add Reminder'}
              </h2>
              <button type="button" onClick={resetForm} className="text-ink-soft hover:text-vermilion">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </div>

            {!editingId && (
              <div className="flex flex-wrap gap-2 mb-4">
                {PRESETS.map((p, i) => (
                  <button
                    key={i} type="button" onClick={() => applyPreset(p)}
                    className="rounded-full bg-moss/10 px-3 py-1 text-xs font-mono text-moss hover:bg-moss/20 transition-all"
                  >
                    + {p.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">Tên sự kiện</label>
                <input
                  type="text" value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="Vd: Họp giao ban" className="w-full rounded border border-ink-faint/30 bg-paper-2 px-3 py-2 text-sm outline-none focus:border-moss" required
                />
              </div>

              <div className="space-y-2">
                <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">Thời gian</label>
                <input
                  type="time" value={time} onChange={(e) => setTime(e.target.value)}
                  className="w-full rounded border border-ink-faint/30 bg-paper-2 px-3 py-2 text-sm outline-none focus:border-moss" required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">Lặp lại vào</label>
              <div className="flex flex-wrap gap-2">
                {ALL_DAYS.map((day) => (
                  <button
                    key={day} type="button" onClick={() => toggleDay(day)}
                    className={cn("rounded px-3 py-1.5 text-xs font-mono uppercase transition-all border", selectedDays.includes(day) ? "bg-moss border-moss text-paper" : "bg-paper border-ink-faint/30 text-ink-soft hover:border-moss/50 hover:text-moss")}
                  >
                    {DAYS_MAP[day]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">Bắt đầu từ (Tùy chọn)</label>
                <input
                  type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded border border-ink-faint/30 bg-paper-2 px-3 py-2 text-sm outline-none transition-all focus:border-moss text-ink"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[0.7rem] font-mono uppercase tracking-wider text-ink-soft">Kết thúc vào (Tùy chọn)</label>
                <input
                  type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} min={startDate}
                  className="w-full rounded border border-ink-faint/30 bg-paper-2 px-3 py-2 text-sm outline-none transition-all focus:border-moss text-ink"
                />
              </div>
            </div>

            <button type="submit" disabled={!name.trim() || selectedDays.length === 0 || saveMutation.isPending} className="rounded bg-moss px-5 py-2 font-mono text-[0.7rem] uppercase tracking-wider text-paper transition-all hover:bg-moss-dark disabled:opacity-50">
              {saveMutation.isPending ? 'Saving...' : 'Save Reminder'}
            </button>
          </form>
        </Card>
      )}

      {isLoading ? (
        <div className="py-12 text-center text-ink-faint font-mono text-sm animate-pulse">Loading schedule...</div>
      ) : reminders.length === 0 && !isAdding ? (
        <div className="py-12 text-center border border-dashed border-ink-faint/30 rounded-[var(--radius-md)]">
          <p className="text-ink-soft font-serif italic mb-2">Chưa có nhắc nhở nào.</p>
          <button onClick={() => setIsAdding(true)} className="text-moss font-mono text-xs uppercase tracking-wider hover:underline">Create one now</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reminders.map((reminder) => (
            <Card key={reminder.id} className={cn("p-5 flex flex-col justify-between border transition-all group", reminder.isActive ? "border-ink-faint/20 hover:border-moss/30" : "border-ink-faint/10 opacity-60 bg-paper-2")}>
              <div>
                <div className="flex justify-between items-start mb-3">
                  <h3 className={cn("font-semibold text-lg leading-tight pr-4 line-clamp-2", reminder.isActive ? "text-ink" : "text-ink-soft line-through decoration-ink-faint")}>
                    {reminder.name}
                  </h3>
                  <div className="flex items-center gap-1">
                    {/* Toggle Switch */}
                    <button 
                      onClick={() => toggleStatusMutation.mutate({ id: reminder.id, isActive: !reminder.isActive })}
                      className={cn("relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus:outline-none", reminder.isActive ? "bg-moss" : "bg-ink-faint/30")}
                      role="switch" aria-checked={reminder.isActive}
                    >
                      <span className={cn("pointer-events-none block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform", reminder.isActive ? "translate-x-2" : "-translate-x-2")} />
                    </button>
                    
                    <button onClick={() => handleEdit(reminder)} className="p-1 text-ink-faint hover:text-moss opacity-0 group-hover:opacity-100 transition-opacity" title="Edit">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                    </button>
                    <button onClick={() => { if (confirm('Delete this reminder?')) deleteMutation.mutate(reminder.id); }} className="p-1 text-ink-faint hover:text-vermilion opacity-0 group-hover:opacity-100 transition-opacity" title="Delete">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                  </div>
                </div>
                
                <div className={cn("flex items-center gap-2 mb-4", reminder.isActive ? "text-ink-soft" : "text-ink-faint")}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                  <span className="font-mono text-sm font-bold">{reminder.time}</span>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-1 mt-auto">
                {ALL_DAYS.map(day => {
                  const isActive = reminder.daysOfWeek.includes(day);
                  return (
                    <span 
                      key={day} 
                      className={cn("text-[0.65rem] font-mono w-6 h-6 flex items-center justify-center rounded-full border", isActive ? (reminder.isActive ? "border-moss/50 bg-moss/10 text-moss font-bold" : "border-ink-faint/50 bg-ink-faint/10 text-ink-soft") : "border-transparent text-ink-faint/50")}
                    >
                      {DAYS_MAP[day]}
                    </span>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
