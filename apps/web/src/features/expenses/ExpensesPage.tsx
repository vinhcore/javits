import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api, ApiError } from '@/shared/lib/api';
import { Card, CardEyebrow } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { Marginalia } from '@/shared/ui/Marginalia';
import { formatMoney, formatRelative } from '@/shared/lib/format';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import JSZip from 'jszip';
import { LocalGraphView } from './components/LocalGraphView';
import { GlobalGraphView } from './components/GlobalGraphView';

export interface Expense {
  id: string;
  amount: string;
  currency: string;
  category: { name: string } | null;
  note: string | null;
  spentAt: string;
}

interface BudgetStatus {
  categoryName: string;
  spent: number;
  budgetCap: number | null;
  percentUsed: number | null;
  isOverBudget: boolean;
}

interface MonthlySummary {
  totalSpent: number;
  totalBudget: number;
  totalRemaining: number;
  categories: BudgetStatus[];
}

const DEFAULT_CATEGORIES = [
  { name: 'Ăn uống hàng ngày', code: 'daily_food', icon: '🍚' },
  { name: 'Tiền nhà', code: 'rent', icon: '🏠' },
  { name: 'Phí sinh hoạt & Di chuyển', code: 'utilities', icon: '💡' },
  { name: 'Y tế & Dự phòng', code: 'reserve', icon: '🚑' },
  { name: 'Ăn vặt & Gặp gỡ', code: 'snacks', icon: '🍡' },
  { name: 'Chăm sóc cá nhân & Làm đẹp', code: 'personal_care', icon: '💅' },
  { name: 'Mua sắm & Quần áo', code: 'shopping', icon: '🛍️' },
  { name: 'Giải trí & Du lịch', code: 'travel', icon: '✈️' },
  { name: 'Tiết kiệm & Tích lũy', code: 'savings', icon: '🐖' },
  { name: 'Khác', code: 'misc', icon: '📦' },
  { name: 'Chứng khoán', code: 'invest_stocks', icon: '📈' },
  { name: 'Crypto', code: 'invest_crypto', icon: '🪙' },
  { name: 'Vàng', code: 'invest_gold', icon: '🟡' },
];

const newExpenseSchema = z.object({
  amount: z.coerce.number().positive('Phải > 0'),
  category: z.string().trim().min(1).max(64).optional(),
  note: z.string().max(500).optional(),
});

const editExpenseSchema = z.object({
  amount: z.coerce.number().positive('Phải > 0').optional(),
  category: z.string().trim().max(64).optional(),
  note: z.string().max(500).optional(),
});

// ─── Inline Edit Row ─────────────────────────────────────────────────
function EditRow({
  expense,
  onSave,
  onCancel,
  isSaving,
}: {
  expense: Expense;
  onSave: (data: { amount?: number; category?: string; note?: string }) => void;
  onCancel: () => void;
  isSaving: boolean;
}) {
  const [draft, setDraft] = useState({
    amount: expense.amount,
    category: expense.category?.name ?? '',
    note: expense.note ?? '',
  });
  const amountRef = useRef<HTMLInputElement>(null);
  useEffect(() => { amountRef.current?.focus(); }, []);

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape') onCancel();
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  function submit() {
    const parsed = editExpenseSchema.safeParse(draft);
    if (!parsed.success) return;
    onSave({
      amount: parsed.data.amount,
      category: draft.category || undefined,
      note: draft.note || undefined,
    });
  }

  return (
    <li className="grid grid-cols-12 gap-2 py-3 items-center bg-[oklch(1_0_0_/_0.02)] border-l-2 border-vermilion/60 pl-3 -ml-3 rounded-sm">
      <div className="col-span-3">
        <Input
          ref={amountRef}
          inputMode="decimal"
          value={draft.amount}
          onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
          onKeyDown={handleKey}
          className="h-8 text-[0.85rem]"
          placeholder="Amount"
        />
      </div>
      <div className="col-span-3 relative">
        <Input
          value={draft.category}
          onChange={(e) => setDraft({ ...draft, category: e.target.value })}
          onKeyDown={handleKey}
          className="h-8 text-[0.85rem]"
          placeholder="Category"
        />
      </div>
      <div className="col-span-4">
        <Input
          value={draft.note}
          onChange={(e) => setDraft({ ...draft, note: e.target.value })}
          onKeyDown={handleKey}
          className="h-8 text-[0.85rem]"
          placeholder="Note"
        />
      </div>
      <div className="col-span-2 flex justify-end gap-1.5">
        <Button size="sm" variant="seal" onClick={submit} disabled={isSaving}>
          {isSaving ? '…' : '✓'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={isSaving}>
          ✕
        </Button>
      </div>
    </li>
  );
}

// ─── Expense Row ──────────────────────────────────────────────────────
function ExpenseRow({
  expense,
  onEdit,
  onDelete,
  onShowObsidian,
  isDeleting,
}: {
  expense: Expense;
  onEdit: () => void;
  onDelete: () => void;
  onShowObsidian: () => void;
  isDeleting: boolean;
}) {
  const { t } = useTranslation();
  return (
    <li className="grid grid-cols-12 gap-4 py-4 items-baseline group border-b border-ink/10 last:border-0">
      <span className="col-span-2 num text-[0.85rem] text-ink-soft">
        {formatRelative(expense.spentAt)}
      </span>
      <span className="col-span-3 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-ink-2">
        {expense.category?.name ?? '—'}
      </span>
      <span className="col-span-3 font-serif italic text-ink-2 truncate">
        {expense.note ?? (
          <span className="text-ink-faint">({t('expenses.no_note', 'no note')})</span>
        )}
      </span>
      <span className="col-span-2 num text-right text-ink">
        {formatMoney(expense.amount, expense.currency)}
      </span>
      <div className="col-span-2 flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <button
          onClick={onShowObsidian}
          title="Xem Obsidian Note"
          className="h-7 w-7 flex items-center justify-center rounded text-purple-600 hover:text-purple-500 hover:bg-purple-950/20 transition-colors text-[0.75rem] border border-purple-200/20 shadow-sm cursor-pointer"
        >
          📄
        </button>
        <button
          onClick={onEdit}
          title={t('expenses.edit', 'Edit')}
          className="h-7 w-7 flex items-center justify-center rounded text-ink-soft hover:text-ink hover:bg-[oklch(1_0_0_/_0.06)] transition-colors text-[0.8rem] cursor-pointer"
        >
          ✎
        </button>
        <button
          onClick={onDelete}
          disabled={isDeleting}
          title={t('expenses.delete', 'Delete')}
          className="h-7 w-7 flex items-center justify-center rounded text-ink-soft hover:text-vermilion hover:bg-vermilion/10 transition-colors text-[0.8rem] disabled:opacity-40 cursor-pointer"
        >
          {isDeleting ? '…' : '✕'}
        </button>
      </div>
    </li>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────
export function ExpensesPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth() + 1; // 1-12

  const startOfMonthDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endOfMonthDate = new Date(year, month, 0, 23, 59, 59, 999);

  const list = useQuery({
    queryKey: ['expenses', year, month],
    queryFn: () =>
      api.get<{ expenses: Expense[] }>(
        `/api/v1/expenses?from=${startOfMonthDate.toISOString()}&to=${endOfMonthDate.toISOString()}&limit=1000`
      ),
  });

  const summary = useQuery({
    queryKey: ['money', 'summary', year, month],
    queryFn: () => api.get<MonthlySummary>(`/api/v1/money/summary?year=${year}&month=${month}`),
  });

  const [draft, setDraft] = useState({ amount: '', category: '', note: '' });
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isSettingBudget, setIsSettingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState('');

  const [selectedObsidianExpense, setSelectedObsidianExpense] = useState<Expense | null>(null);
  const [liveMarkdown, setLiveMarkdown] = useState<string>('');
  const [isLoadingMarkdown, setIsLoadingMarkdown] = useState(false);
  const [modalTab, setModalTab] = useState<'note' | 'graph'>('note');

  useEffect(() => {
    if (!selectedObsidianExpense) {
      setLiveMarkdown('');
      return;
    }
    setModalTab('note');
    
    setIsLoadingMarkdown(true);
    api.get<{ expense: any; markdown: string }>(`/api/v1/expenses/${selectedObsidianExpense.id}`)
      .then((res) => {
        setLiveMarkdown(res.markdown);
      })
      .catch((err) => {
        console.error('Failed to fetch obsidian note:', err);
        const spentDate = new Date(selectedObsidianExpense.spentAt);
        const amountStr = parseFloat(selectedObsidianExpense.amount).toLocaleString('vi-VN');
        const categoryName = selectedObsidianExpense.category?.name || 'Khác';
        setLiveMarkdown(`---
type: expense
amount: ${selectedObsidianExpense.amount}
currency: ${selectedObsidianExpense.currency}
category: misc
spentAt: ${spentDate.toISOString()}
tags:
  - expense/misc
---

# 💸 Chi tiêu: ${amountStr} VND (${selectedObsidianExpense.note || '—'})

> [!info] Chi tiết giao dịch
> - **Số tiền:** ==${amountStr} VND==
> - **Hạng mục:** 📦 ${categoryName}
> - **Thời gian:** ${spentDate.toLocaleString('vi-VN')}
> - **Ghi chú:** ${selectedObsidianExpense.note || '—'}`);
      })
      .finally(() => {
        setIsLoadingMarkdown(false);
      });
  }, [selectedObsidianExpense]);

  const handleCopySelectedMarkdown = () => {
    if (!liveMarkdown) return;
    navigator.clipboard.writeText(liveMarkdown);
    alert('Đã sao chép Obsidian Markdown vào Clipboard! 🎉');
  };

  const handleDownloadSelectedNote = () => {
    if (!liveMarkdown || !selectedObsidianExpense) return;
    const categoryName = selectedObsidianExpense.category?.name || 'misc';
    const dateStr = selectedObsidianExpense.spentAt.slice(0, 10);
    const filename = `${dateStr}_${categoryName}.md`;

    const blob = new Blob([liveMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportVault = async () => {
    try {
      const response = await api.get<{ notes: Array<{ path: string; content: string }> }>('/api/v1/expenses/export');
      const zip = new JSZip();
      
      response.notes.forEach((note) => {
        zip.file(note.path, note.content);
      });
      
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Javits_Obsidian_Vault.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      alert('Đã xuất thành công toàn bộ Vault chi tiêu thành file Javits_Obsidian_Vault.zip! 🎒 Hãy giải nén và mở trong Obsidian.');
    } catch (err) {
      console.error('Failed to export vault:', err);
      alert('Có lỗi khi xuất vault. Hãy chắc chắn bạn đã đồng bộ tài khoản!');
    }
  };

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['expenses'] });
    qc.invalidateQueries({ queryKey: ['money', 'summary'] });
  };

  const create = useMutation({
    mutationFn: (input: { amount: number; category?: string; note?: string; spentAt?: Date }) =>
      api.post('/api/v1/expenses', input),
    onSuccess: () => {
      setDraft({ amount: '', category: '', note: '' });
      setError(null);
      invalidate();
    },
    onError: (e) => {
      setError(e instanceof ApiError ? e.message : t('expenses.save_error', 'Không lưu được. Thử lại.'));
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: object }) =>
      api.patch(`/api/v1/expenses/${id}`, data),
    onSuccess: () => {
      setEditingId(null);
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/expenses/${id}`),
    onSuccess: () => {
      setDeletingId(null);
      invalidate();
    },
  });

  const setGlobalBudget = useMutation({
    mutationFn: (amount: number) => 
      api.post('/api/mcp/tools/money.set_budget', { category_code: 'total', amount }),
    onSuccess: () => {
      setIsSettingBudget(false);
      invalidate();
    },
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = newExpenseSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t('expenses.invalid_input', 'Invalid input'));
      return;
    }
    
    const isCurrentMonth =
      selectedDate.getFullYear() === new Date().getFullYear() &&
      selectedDate.getMonth() === new Date().getMonth();

    const spentAt = isCurrentMonth
      ? new Date()
      : new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1, 12, 0, 0);

    create.mutate({
      ...parsed.data,
      spentAt,
    });
  }

  function handleDelete(id: string) {
    if (window.confirm(t('expenses.confirm_delete', 'Xóa khoản chi này?'))) {
      setDeletingId(id);
      remove.mutate(id);
    }
  }

  function handleSetBudget() {
    const amt = parseFloat(budgetDraft);
    if (!isNaN(amt) && amt > 0) {
      setGlobalBudget.mutate(amt);
    }
  }

  return (
    <article className="space-y-12">
      {/* === Masthead === */}
      <header className="grid grid-cols-12 gap-6 items-end">
        <div className="col-span-12 md:col-span-8">
          <div className="font-mono text-[0.7rem] uppercase tracking-[0.22em] text-vermilion mb-3">
            {t('expenses.eyebrow', 'volume ii · ledger')}
          </div>
          <h1 className="font-display text-[clamp(2.25rem,5.5vw,4rem)] leading-[0.98] tracking-[-0.015em]">
            {t('expenses.title', 'The ')}
            <em className="text-vermilion">{t('expenses.title_em', 'ledger')}</em>.
          </h1>
          <div className="mt-6 flex flex-wrap items-center gap-6">
            {/* Month Selector */}
            <div className="flex items-center gap-1.5 border border-ink/10 rounded-xl p-1 bg-paper-3/50 shadow-sm">
              <button
                type="button"
                onClick={() => setSelectedDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-ink/5 text-ink-soft hover:text-ink transition-colors cursor-pointer text-sm font-bold"
                title="Tháng trước"
              >
                ←
              </button>
              <div className="relative flex items-center px-1">
                <input
                  type="month"
                  value={`${year}-${month.toString().padStart(2, '0')}`}
                  onChange={(e) => {
                    const [y, m] = e.target.value.split('-');
                    if (y && m) {
                      setSelectedDate(new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1));
                    }
                  }}
                  className="font-mono text-[0.72rem] font-bold text-ink bg-transparent border-none outline-none focus:ring-0 cursor-pointer w-[7.5rem] text-center"
                />
              </div>
              <button
                type="button"
                onClick={() => setSelectedDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-ink/5 text-ink-soft hover:text-ink transition-colors cursor-pointer text-sm font-bold"
                title="Tháng sau"
              >
                →
              </button>
            </div>

            <div className="h-10 w-px bg-ink/10 hidden sm:block" />

            <div className="space-y-1">
              <div className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-soft">
                {t('expenses.recorded_month', `recorded · tháng ${month}/${year}`)}
              </div>
              <div className="num text-[1.8rem] leading-none text-ink">
                {summary.isLoading ? '...' : formatMoney(summary.data?.totalSpent ?? 0)}
              </div>
            </div>
            
            <div className="h-10 w-px bg-ink/10" />

            <div className="space-y-1">
              <div className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-soft">
                {t('expenses.remaining_budget', 'remaining')}
              </div>
              <div className={cn(
                "num text-[1.8rem] leading-none",
                summary.isLoading 
                  ? "text-ink-soft" 
                  : (summary.data?.totalRemaining ?? 0) < 0 
                    ? "text-vermilion" 
                    : "text-moss"
              )}>
                {summary.isLoading ? '...' : formatMoney(summary.data?.totalRemaining ?? 0)}
              </div>
            </div>

            <div className="h-10 w-px bg-ink/10" />

            <div className="space-y-1 relative group">
              <div className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-soft flex items-center gap-2">
                {t('expenses.global_budget', 'total budget')}
                <button 
                  onClick={() => {
                    setBudgetDraft(summary.data?.totalBudget.toString() || '');
                    setIsSettingBudget(true);
                  }}
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-vermilion hover:underline"
                >
                  {t('expenses.edit_budget', 'Edit')}
                </button>
              </div>
              {isSettingBudget ? (
                <div className="flex items-center gap-2">
                  <Input 
                    value={budgetDraft}
                    onChange={(e) => setBudgetDraft(e.target.value)}
                    className="h-8 w-32 text-sm"
                    autoFocus
                  />
                  <Button size="sm" variant="seal" onClick={handleSetBudget}>✓</Button>
                  <Button size="sm" variant="ghost" onClick={() => setIsSettingBudget(false)}>✕</Button>
                </div>
              ) : (
                <div className="num text-[1.8rem] leading-none text-ink-soft">
                  {summary.isLoading ? '...' : formatMoney(summary.data?.totalBudget ?? 0)}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="col-span-12 md:col-span-4 flex justify-end pb-1.5">
          <button
            onClick={handleExportVault}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-950/20 border border-purple-800/30 text-purple-300 font-mono text-[0.7rem] uppercase tracking-wider hover:bg-purple-900/30 hover:border-purple-600/50 transition-all duration-300 shadow-[0_4px_20px_rgba(147,51,234,0.05)] cursor-pointer active:scale-95"
          >
            <svg className="w-4 h-4 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            🎒 Export Vault (Zip)
          </button>
        </div>
      </header>

      {/* === New Entry + Budget Status === */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-8">
        {/* New entry form */}
        <div className="md:col-span-5 space-y-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-[1.25rem]">{t('expenses.new_entry', 'New entry.')}</h2>
            <CardEyebrow>{t('expenses.compose', 'compose')}</CardEyebrow>
          </div>
          <Card className="!p-6">
            <form onSubmit={onSubmit} className="space-y-6">
              <div className="space-y-4">
                <label className="block">
                  <span className="font-mono text-[0.68rem] uppercase tracking-[0.22em] text-ink-soft">
                    {t('expenses.amount_label', 'Amount (₫)')}
                  </span>
                  <Input
                    inputMode="decimal"
                    placeholder="50000"
                    value={draft.amount}
                    onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                    autoFocus
                  />
                </label>
                
                <div className="space-y-2">
                  <span className="font-mono text-[0.68rem] uppercase tracking-[0.22em] text-ink-soft">
                    {t('expenses.category_label', 'Category')}
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={DEFAULT_CATEGORIES.some(c => c.name === draft.category) ? draft.category : (draft.category !== '' ? 'Custom' : '')}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'Custom') {
                          setDraft({ ...draft, category: ' ' }); // Use space to trigger custom input display
                        } else {
                          setDraft({ ...draft, category: val });
                        }
                      }}
                      className="h-10 w-full sm:w-1/2 rounded-[var(--radius)] border border-ink/20 bg-slate-900 px-3 py-2 text-[0.85rem] text-ink focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400/50 transition-colors cursor-pointer"
                    >
                      <option value="" disabled>Chọn hạng mục...</option>
                      {DEFAULT_CATEGORIES.map((cat) => (
                        <option key={cat.code} value={cat.name} className="bg-slate-900 text-ink">
                          {cat.icon} {cat.name}
                        </option>
                      ))}
                      <option value="Custom" className="bg-slate-900 text-ink">📦 Nhập hạng mục khác...</option>
                    </select>

                    {(!DEFAULT_CATEGORIES.some(c => c.name === draft.category) && draft.category !== '') && (
                      <Input
                        placeholder={t('expenses.category_custom', 'Nhập tên hạng mục...')}
                        value={draft.category.trim()}
                        onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                        className="w-full sm:w-1/2"
                        autoFocus
                      />
                    )}
                  </div>
                </div>

                <label className="block">
                  <span className="font-mono text-[0.68rem] uppercase tracking-[0.22em] text-ink-soft">
                    {t('expenses.note_label', 'Note')}
                  </span>
                  <Input
                    placeholder={t('expenses.note_placeholder', 'cà phê chiều')}
                    value={draft.note}
                    onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  />
                </label>
              </div>
              <Button type="submit" variant="seal" className="w-full" disabled={create.isPending}>
                {create.isPending
                  ? t('expenses.stamping', 'Stamping…')
                  : t('expenses.record_entry', 'Record Entry')}
              </Button>
              {error && <p className="font-serif italic text-[0.92rem] text-vermilion">{error}</p>}
            </form>
          </Card>
        </div>

        {/* Budget categories */}
        <div className="md:col-span-7 space-y-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-[1.25rem]">
              {t('expenses.budget_title', 'Category Budgets.')}
            </h2>
            <CardEyebrow>{t('expenses.budget_eyebrow', 'status')}</CardEyebrow>
          </div>

          {summary.isLoading ? (
            <p className="font-serif italic text-ink-soft">
              {t('expenses.calculating', 'Calculating...')}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-6">
              {summary.data?.categories.map((cat) => (
                <div key={cat.categoryName} className="group">
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="font-mono text-[0.7rem] uppercase tracking-[0.15em] text-ink truncate max-w-[120px]">
                      {cat.categoryName}
                    </span>
                    <span className="num text-[0.75rem] text-ink-soft">
                      {formatMoney(cat.spent)}
                    </span>
                  </div>
                  <div className="h-1 bg-paper-3 overflow-hidden relative">
                    <div
                      className={`h-full transition-all duration-500 ${cat.isOverBudget ? 'bg-vermilion' : 'bg-ink'}`}
                      style={{ width: `${Math.min(cat.percentUsed ?? 0, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="num text-[0.6rem] text-ink-faint">
                      {cat.budgetCap ? `${formatMoney(cat.budgetCap)} limit` : 'no limit'}
                    </span>
                    {cat.isOverBudget && (
                      <span className="font-mono text-[0.55rem] uppercase text-vermilion tracking-widest">
                        {t('expenses.exceeded', 'over')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* === Global Graph === */}
      <section className="my-12">
        <GlobalGraphView 
          expenses={list.data?.expenses || []} 
          onShowObsidian={(e) => setSelectedObsidianExpense(e)}
        />
      </section>

      {/* === List === */}
      <section>
        <div className="flex items-baseline justify-between mb-5">
          <h2 className="font-display text-[1.5rem]">
            {t('expenses.recent_entries', 'Recent entries.')}
          </h2>
          <div className="flex items-center gap-4">
            <span className="font-mono text-[0.7rem] uppercase tracking-[0.2em] text-ink-soft">
              {list.data?.expenses.length ?? 0} {t('expenses.lines', 'lines')}
            </span>
            {editingId && (
              <span className="font-mono text-[0.62rem] uppercase tracking-[0.15em] text-vermilion animate-pulse">
                {t('expenses.editing_mode', '● editing')}
              </span>
            )}
          </div>
        </div>

        {list.isLoading ? (
          <p className="font-serif italic text-ink-soft">
            {t('expenses.reading', 'Reading the page…')}
          </p>
        ) : list.isError ? (
          <p className="font-serif italic text-vermilion">
            {t('expenses.load_error', 'Could not load entries.')}{' '}
            {list.error instanceof ApiError ? list.error.message : ''}
          </p>
        ) : list.data!.expenses.length === 0 ? (
          <div className="grid grid-cols-12 gap-8">
            <div className="col-span-12 md:col-span-8">
              <p className="font-serif italic text-[1.05rem] text-ink-soft">
                {t(
                  'expenses.blank_ledger',
                  'The ledger is blank. Open it with one entry — even a zero is a rep.',
                )}
              </p>
            </div>
            <Marginalia number="i" className="col-span-12 md:col-span-4">
              {t(
                'expenses.marginalia',
                'Atomic Habits, Ch. 14: "Make it small enough that you can\'t say no." A 1₫ test entry is enough.',
              )}
            </Marginalia>
          </div>
        ) : (
          <ul className="border-t border-ink/10">
            {list.data!.expenses.map((e) =>
              editingId === e.id ? (
                <EditRow
                  key={e.id}
                  expense={e}
                  isSaving={update.isPending}
                  onSave={(data) => update.mutate({ id: e.id, data })}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <ExpenseRow
                  key={e.id}
                  expense={e}
                  isDeleting={deletingId === e.id && remove.isPending}
                  onEdit={() => setEditingId(e.id)}
                  onDelete={() => handleDelete(e.id)}
                  onShowObsidian={() => setSelectedObsidianExpense(e)}
                />
              ),
            )}
          </ul>
        )}

        {list.data && list.data.expenses.length > 0 && !editingId && (
          <p className="mt-4 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-ink-faint text-center">
            {t('expenses.hover_hint', 'Hover a row to edit, delete or view Obsidian note · Esc to cancel')}
          </p>
        )}
      </section>

      {/* === Obsidian Modal Overlay === */}
      {selectedObsidianExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fade-in">
          <div className="relative w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-zinc-100 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.85)] font-mono text-sm leading-relaxed overflow-hidden">
            {/* Background glowing circle */}
            <div className="absolute top-0 right-0 -mr-16 -mt-16 h-48 w-48 rounded-full bg-purple-500/5 blur-3xl" />
            
            {/* Obsidian Window Border */}
            <div className="mb-6 flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.4)]" />
                <span className="h-3 w-3 rounded-full bg-yellow-500/80 shadow-[0_0_8px_rgba(234,179,8,0.4)]" />
                <span className="h-3 w-3 rounded-full bg-green-500/80 shadow-[0_0_8px_rgba(34,197,94,0.4)]" />
              </div>
              <div className="text-[0.65rem] font-bold uppercase tracking-widest text-purple-400 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-purple-500 animate-ping" />
                Obsidian Note Reader
              </div>
              <button 
                onClick={() => setSelectedObsidianExpense(null)}
                className="text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer text-base leading-none p-1"
              >
                ✕
              </button>
            </div>

            {isLoadingMarkdown ? (
              <div className="h-64 flex flex-col items-center justify-center gap-3 text-zinc-500">
                <span className="h-6 w-6 rounded-full border-2 border-purple-500 border-t-transparent animate-spin" />
                <span>Loading note from Vault...</span>
              </div>
            ) : (
              <div className="max-h-[60vh] overflow-y-auto pr-1 space-y-6 scrollbar-thin">
                {/* Modal Tab Bar */}
                <div className="flex border-b border-zinc-800/80 mb-4">
                  <button
                    onClick={() => setModalTab('note')}
                    className={cn(
                      "flex-1 pb-2.5 text-[0.68rem] uppercase tracking-wider font-bold border-b-2 transition-all cursor-pointer",
                      modalTab === 'note'
                        ? "border-purple-500 text-purple-400"
                        : "border-transparent text-zinc-500 hover:text-zinc-300"
                    )}
                  >
                    📄 Markdown Note
                  </button>
                  <button
                    onClick={() => setModalTab('graph')}
                    className={cn(
                      "flex-1 pb-2.5 text-[0.68rem] uppercase tracking-wider font-bold border-b-2 transition-all cursor-pointer",
                      modalTab === 'graph'
                        ? "border-purple-500 text-purple-400"
                        : "border-transparent text-zinc-500 hover:text-zinc-300"
                    )}
                  >
                    🕸️ Local Graph
                  </button>
                </div>

                {modalTab === 'note' ? (
                  <div className="space-y-6">
                    {/* Obsidian properties panel */}
                    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-4 backdrop-blur-md">
                      <h4 className="mb-3 text-[0.65rem] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1">
                        📋 Properties (YAML)
                      </h4>
                      <div className="space-y-2.5 text-xs text-zinc-400">
                        <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                          <span className="font-semibold text-zinc-500">type</span>
                          <span className="rounded bg-zinc-850 border border-zinc-800 px-2 py-0.5 font-bold text-zinc-300">expense</span>
                        </div>
                        <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                          <span className="font-semibold text-zinc-500">amount</span>
                          <span className="rounded bg-zinc-850 border border-zinc-800 px-2 py-0.5 font-bold text-amber-400">
                            {parseFloat(selectedObsidianExpense.amount).toLocaleString('vi-VN')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
                          <span className="font-semibold text-zinc-500">category</span>
                          <span className="rounded bg-purple-950/60 border border-purple-900/50 px-2 py-0.5 font-bold text-purple-300">
                            {selectedObsidianExpense.category?.name || 'misc'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-zinc-500">tags</span>
                          <div className="flex gap-1">
                            <span className="rounded bg-zinc-850 border border-zinc-800 px-2 py-0.5 text-[0.65rem] text-zinc-400">
                              #expense/{selectedObsidianExpense.category?.name || 'misc'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Rendered Obsidian Callout Card */}
                    <div className="rounded-xl border-l-4 border-purple-500 bg-purple-950/20 p-5 shadow-[0_8px_32px_rgba(168,85,247,0.05)] border border-purple-800/20">
                      <div className="mb-3 flex items-center gap-2 font-bold text-purple-300 text-sm">
                        <span>⚡</span>
                        <span>Chi tiết giao dịch (Callout)</span>
                      </div>
                      <div className="space-y-2 text-xs text-zinc-300">
                        <div className="flex justify-between border-b border-zinc-900 pb-1">
                          <span>Số tiền:</span>
                          <span className="bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded border border-amber-400/30 font-bold shadow-[0_0_12px_rgba(251,191,36,0.15)]">
                            {parseFloat(selectedObsidianExpense.amount).toLocaleString('vi-VN')} VND
                          </span>
                        </div>
                        <div className="flex justify-between border-b border-zinc-900 pb-1">
                          <span>Hạng mục:</span>
                          <span className="text-zinc-200">📦 {selectedObsidianExpense.category?.name || 'Khác'}</span>
                        </div>
                        <div className="flex justify-between border-b border-zinc-900 pb-1">
                          <span>Ghi chú:</span>
                          <span className="italic text-purple-200">{selectedObsidianExpense.note || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Thời gian:</span>
                          <span className="text-zinc-400">{new Date(selectedObsidianExpense.spentAt).toLocaleString('vi-VN')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <LocalGraphView expense={selectedObsidianExpense} />
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 mt-6 border-t border-zinc-800/80 pt-4">
              <button
                onClick={handleCopySelectedMarkdown}
                disabled={isLoadingMarkdown}
                className="flex items-center justify-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold py-3 text-[0.7rem] uppercase tracking-wider transition-all shadow-[0_4px_20px_rgba(147,51,234,0.3)] active:scale-95 cursor-pointer"
              >
                📄 Copy Note
              </button>
              <button
                onClick={handleDownloadSelectedNote}
                disabled={isLoadingMarkdown}
                className="flex items-center justify-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-zinc-200 font-bold py-3 text-[0.7rem] uppercase tracking-wider transition-all border border-zinc-800 active:scale-95 cursor-pointer"
              >
                💾 Tải File .md
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
