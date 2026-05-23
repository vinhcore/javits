import { Card, CardEyebrow, CardHeader, CardTitle } from '@/shared/ui/Card';
import { Marginalia } from '@/shared/ui/Marginalia';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';
import { formatMoney } from '@/shared/lib/format';
import { cn } from '@/shared/lib/cn';
import { BackTrail, SectionTitle } from './ExpertChrome';
import { EXPERTS } from './mock';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { useState, useRef, useEffect } from 'react';

interface BudgetStatus {
  categoryId: string;
  categoryName: string;
  categoryCode: string | null;
  spent: number;
  budgetCap: number | null;
  percentUsed: number | null;
  isOverBudget: boolean;
  targetPercent: number | null;
  categoryIcon: string | null;
}

interface MonthlyFinancialSummary {
  period: string;
  totalSpent: number;
  todayTotal: number;
  totalBudget?: number;
  totalRemaining?: number;
  categories: BudgetStatus[];
  totalIncome?: number;
}

import { ChatBox } from '@/shared/ui/ChatBox';

interface DbExpert {
  id: string;
  type: 'MONEY' | 'GOAL_HABIT' | 'PM' | 'CONCIERGE' | 'CUSTOM';
  name: string;
  prompt: string;
  isEnabled: boolean;
  isBuiltin: boolean;
}

const money = EXPERTS.find((e) => e.type === 'money')!;

export function MoneyExpertPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['money', 'summary'],
    queryFn: () => api.get<MonthlyFinancialSummary>('/api/v1/money/summary'),
  });

  const { data: expertsData, isLoading: expertsLoading } = useQuery({
    queryKey: ['experts'],
    queryFn: () => api.get<{ experts: DbExpert[] }>('/api/v1/experts'),
  });

  const moneyExpert = expertsData?.experts.find(e => e.type === 'MONEY');

  const [promptText, setPromptText] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);

  useEffect(() => {
    if (moneyExpert) {
      setPromptText(moneyExpert.prompt);
      setIsEnabled(moneyExpert.isEnabled);
    }
  }, [moneyExpert]);

  const updateExpertMutation = useMutation({
    mutationFn: (vars: { prompt: string; isEnabled: boolean }) =>
      api.patch(`/api/v1/experts/${moneyExpert!.id}`, vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['experts'] });
    },
  });

  const isChanged = moneyExpert && (promptText !== moneyExpert.prompt || isEnabled !== moneyExpert.isEnabled);

  const handleDiscard = () => {
    if (moneyExpert) {
      setPromptText(moneyExpert.prompt);
      setIsEnabled(moneyExpert.isEnabled);
    }
  };


  const updateBudgetMutation = useMutation({
    mutationFn: (vars: { categoryId: string; amount: number }) =>
      api.put('/api/v1/money/budgets', vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['money', 'summary'] });
    },
  });

  const updateTotalBudgetMutation = useMutation({
    mutationFn: (vars: { totalBudget: number | null }) =>
      api.patch('/api/v1/money/budgets/total', vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['money', 'summary'] });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: (vars: { name: string; icon: string; targetPercent?: number; budgetCap?: number }) =>
      api.post('/api/v1/money/categories', vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['money', 'summary'] });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: (vars: { id: string; name?: string; icon?: string; targetPercent?: number; budgetCap?: number | null }) =>
      api.patch(`/api/v1/money/categories/${vars.id}`, vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['money', 'summary'] });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) =>
      api.delete(`/api/v1/money/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['money', 'summary'] });
    },
  });

  // Modal & Form state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  
  const [formName, setFormName] = useState('');
  const [formIcon, setFormIcon] = useState('📦');
  const [formTargetPercent, setFormTargetPercent] = useState<number | ''>('');
  const [formBudgetCap, setFormBudgetCap] = useState<number | ''>('');
  const [formError, setFormError] = useState('');

  const handleOpenCreate = () => {
    setModalMode('create');
    setSelectedCategoryId(null);
    setFormName('');
    setFormIcon('📦');
    setFormTargetPercent('');
    setFormBudgetCap('');
    setFormError('');
    setModalOpen(true);
  };

  const handleOpenEdit = (b: BudgetStatus) => {
    setModalMode('edit');
    setSelectedCategoryId(b.categoryId);
    setFormName(b.categoryName);
    setFormIcon(b.categoryIcon || '📦');
    setFormTargetPercent(b.targetPercent !== null ? b.targetPercent : '');
    setFormBudgetCap(b.budgetCap !== null ? b.budgetCap : '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formName.trim()) {
      setFormError('Tên hạng mục không được để trống');
      return;
    }

    const targetPercentVal = formTargetPercent === '' ? 0 : Number(formTargetPercent);
    const budgetCapVal = formBudgetCap === '' ? null : Number(formBudgetCap);

    try {
      if (modalMode === 'create') {
        await createCategoryMutation.mutateAsync({
          name: formName.trim(),
          icon: formIcon.trim() || '📦',
          targetPercent: targetPercentVal,
          budgetCap: budgetCapVal ?? undefined,
        });
      } else {
        if (!selectedCategoryId) return;
        await updateCategoryMutation.mutateAsync({
          id: selectedCategoryId,
          name: formName.trim(),
          icon: formIcon.trim() || '📦',
          targetPercent: targetPercentVal,
          budgetCap: budgetCapVal,
        });
      }
      setModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Đã xảy ra lỗi, vui lòng thử lại');
    }
  };

  const handleDelete = async () => {
    if (!selectedCategoryId) return;
    if (window.confirm('Bạn có chắc chắn muốn xóa hạng mục này? Mọi chi tiêu thuộc hạng mục này sẽ được chuyển thành "Chưa phân loại".')) {
      try {
        await deleteCategoryMutation.mutateAsync(selectedCategoryId);
        setModalOpen(false);
      } catch (err: any) {
        setFormError(err.message || 'Không thể xóa hạng mục');
      }
    }
  };

  const summary = data || { todayTotal: 0, totalSpent: 0, totalBudget: 0, totalRemaining: 0, categories: [], totalIncome: 0 };
  const totalIncome = summary.totalIncome || 0;
  // If user has a totalBudget explicitly set, we should show that.
  // The API returns totalBudget in the summary (from domain/money.ts)
  const monthlyTarget = summary.totalBudget || 0;
  const topCategory = summary.categories[0] || { categoryName: 'Chưa có', spent: 0 };
  const topShare = summary.totalSpent > 0 ? Math.round((topCategory.spent / summary.totalSpent) * 100) : 0;

  const maxVal = Math.max(totalIncome, summary.totalSpent, 1000);
  const incomeHeight = maxVal > 0 ? (totalIncome / maxVal) * 100 : 0;
  const spentHeight = maxVal > 0 ? (summary.totalSpent / maxVal) * 100 : 0;

  return (
    <article className="space-y-16">
      <BackTrail />

      <header className="grid grid-cols-12 gap-6 items-end">
        <div className="col-span-12 md:col-span-9">
          <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-vermilion mb-4">
            <span className="pulse-dot" /> department · {money.routeSection} · money
          </div>
          <h1 className="font-display font-semibold text-[clamp(2.25rem,5.5vw,4.25rem)] leading-[1] tracking-[-0.025em]">
            <span className="gradient-text">Money</span>.
          </h1>
          <p className="mt-5 font-sans text-[1.05rem] leading-relaxed text-ink-2 max-w-[60ch]">
            {money.voiceTagline} Reads the shared ledger; never moves money. Chỉnh prompt phía dưới
            để dạy giọng riêng (vd: "6 cái lọ Lý Hà Linh").
          </p>
          <blockquote className="mt-6 font-serif italic text-[1.05rem] leading-[1.6] text-ink-2 border-l-2 border-vermilion pl-4 max-w-[60ch]">
            {money.sampleQuote}
          </blockquote>
        </div>
      </header>

      {/* Prominent Remaining Budget Banner above Section I */}
      <div className="rounded-[var(--radius-sm)] border border-ink/10 bg-paper-2 p-8 relative overflow-hidden shadow-lg animate-in fade-in duration-500">
        <div className="absolute top-0 right-0 -mr-8 -mt-8 h-32 w-32 rounded-full bg-vermilion/5 blur-3xl" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="font-mono text-[0.68rem] uppercase tracking-[0.25em] text-vermilion font-bold">
              remaining budget · ngân sách còn lại
            </div>
            <h2 className="font-display text-[1.2rem] text-ink font-semibold">
              Số dư chi tiêu khả dụng trong tháng này
            </h2>
          </div>
          <div className="flex items-baseline gap-2">
            <span className={cn(
              "font-mono text-[2.75rem] font-bold tracking-tight leading-none",
              (summary.totalRemaining ?? 0) < 0 ? "text-vermilion animate-pulse" : "text-moss"
            )}>
              {formatMoney(summary.totalRemaining ?? 0, 'VND', 'vi-VN')}
            </span>
          </div>
        </div>
        {monthlyTarget > 0 && (
          <div className="mt-6 space-y-2 relative z-10">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-3 shadow-inner">
              <div
                className={cn("h-full rounded-full transition-all duration-1000 ease-out", (summary.totalRemaining ?? 0) < 0 ? 'bg-vermilion' : 'bg-moss')}
                style={{ width: `${Math.min(100, (summary.totalSpent / monthlyTarget) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[0.75rem] font-mono text-ink-soft">
              <span>Đã tiêu: {formatMoney(summary.totalSpent, 'VND', 'vi-VN')}</span>
              <span>Ngân sách: {formatMoney(monthlyTarget, 'VND', 'vi-VN')}</span>
            </div>
          </div>
        )}
      </div>

      {/* === Section 1: Báo cáo === */}
      <section className="space-y-6">
        <SectionTitle eyebrow="i · báo cáo" title="Recent ledger" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <ReportCard label="today" amount={summary.todayTotal} hint="Hôm nay" />
          <ReportCard
            label="this month"
            amount={summary.totalSpent}
            hint="Tổng chi tháng này"
          />
          <ReportCard
            label="budget"
            amount={monthlyTarget}
            hint={monthlyTarget > 0 ? `Đã dùng ${Math.round((summary.totalSpent / monthlyTarget) * 100)}%` : 'Chưa thiết lập ngân sách'}
            progress={monthlyTarget > 0 ? summary.totalSpent / monthlyTarget : undefined}
            onSave={(val) => updateTotalBudgetMutation.mutate({ totalBudget: val })}
            isEditable
          />
        </div>

        <Card className="p-6 relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-4 max-w-[24ch]">
              <CardEyebrow>so sánh thu chi · income vs spent</CardEyebrow>
              <CardTitle className="!text-[1.4rem]">Thống kê dòng tiền</CardTitle>
              <p className="text-[0.86rem] text-ink-soft leading-relaxed">
                Biểu đồ cột so sánh tổng thu nhập và chi tiêu thực tế trong tháng.
              </p>
              
              <div className="space-y-3 pt-2 font-mono text-[0.8rem]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-moss" />
                    <span className="text-ink-soft">Tổng thu:</span>
                  </div>
                  <span className="font-semibold text-moss">
                    +{formatMoney(totalIncome, 'VND', 'vi-VN')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-vermilion" />
                    <span className="text-ink-soft">Tổng chi:</span>
                  </div>
                  <span className="font-semibold text-vermilion">
                    -{formatMoney(summary.totalSpent, 'VND', 'vi-VN')}
                  </span>
                </div>
                <hr className="border-[oklch(1_0_0_/_0.06)]" />
                <div className="flex items-center justify-between text-[0.85rem]">
                  <span className="text-ink">Net cashflow:</span>
                  <span className={cn(
                    "font-bold",
                    totalIncome - summary.totalSpent >= 0 ? "text-moss" : "text-vermilion"
                  )}>
                    {totalIncome - summary.totalSpent >= 0 ? "+" : ""}
                    {formatMoney(totalIncome - summary.totalSpent, 'VND', 'vi-VN')}
                  </span>
                </div>
              </div>
            </div>

            {/* Premium SVG/HTML column chart */}
            <div className="flex-1 flex items-end justify-center gap-12 md:gap-16 pt-8 h-[220px] bg-[oklch(1_0_0_/_0.01)] rounded-[var(--radius-sm)] border border-ink/5 p-6 relative">
              {/* Grid background lines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none p-6 opacity-30">
                <div className="border-b border-ink/10 w-full" />
                <div className="border-b border-ink/10 w-full" />
                <div className="border-b border-ink/10 w-full" />
                <div className="w-full" />
              </div>
              
              {/* Income Column */}
              <div className="flex flex-col items-center gap-2 w-16 relative z-10 group">
                <div className="h-32 w-full flex items-end justify-center relative">
                  <div className="absolute -top-8 scale-0 group-hover:scale-100 transition-all duration-200 bg-ink text-paper text-[0.7rem] px-2 py-1 rounded font-mono shadow whitespace-nowrap z-30">
                    {formatMoney(totalIncome, 'VND', 'vi-VN')}
                  </div>
                  <div 
                    className="w-full rounded-t-lg bg-gradient-to-t from-moss/10 to-moss border-t border-moss/40 transition-all duration-1000 ease-out shadow-lg hover:brightness-110 cursor-pointer"
                    style={{ height: `${Math.max(4, incomeHeight)}%` }}
                  />
                </div>
                <span className="font-mono text-[0.7rem] uppercase tracking-wider text-ink-soft">Thu</span>
              </div>

              {/* Expense Column */}
              <div className="flex flex-col items-center gap-2 w-16 relative z-10 group">
                <div className="h-32 w-full flex items-end justify-center relative">
                  <div className="absolute -top-8 scale-0 group-hover:scale-100 transition-all duration-200 bg-ink text-paper text-[0.7rem] px-2 py-1 rounded font-mono shadow whitespace-nowrap z-30">
                    {formatMoney(summary.totalSpent, 'VND', 'vi-VN')}
                  </div>
                  <div 
                    className="w-full rounded-t-lg bg-gradient-to-t from-vermilion/10 to-vermilion border-t border-vermilion/40 transition-all duration-1000 ease-out shadow-lg hover:brightness-110 cursor-pointer"
                    style={{ height: `${Math.max(4, spentHeight)}%` }}
                  />
                </div>
                <span className="font-mono text-[0.7rem] uppercase tracking-wider text-ink-soft">Chi</span>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardEyebrow>top category — month-to-date</CardEyebrow>
            <span className="font-mono text-[0.7rem] tracking-[0.2em] text-ink-soft">
              {topShare}%
            </span>
          </CardHeader>
          <CardTitle className="!text-[1.4rem] flex items-baseline gap-3">
            <span className="font-serif italic text-ink">{topCategory.categoryName}</span>
            <span className="num text-ink-soft text-[1.1rem]">
              {formatMoney(topCategory.spent)}
            </span>
          </CardTitle>
          <div className="mt-4 h-1 bg-paper-3 overflow-hidden">
            <div
              className="h-full bg-vermilion"
              style={{ width: `${topShare}%` }}
            />
          </div>
        </Card>
      </section>

      {/* === Section 2: Ngân sách === */}
      <section className="space-y-6">
        <div className="flex items-end justify-between">
          <SectionTitle eyebrow="ii · ngân sách" title="Budget bars" />
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5"
          >
            <span className="text-[1.1rem] font-bold">+</span> Thêm hạng mục
          </Button>
        </div>

        <Card className="!p-0 overflow-hidden">
          {isLoading ? (
            <div className="px-6 py-5 text-ink-soft text-[0.92rem]">Đang tải dữ liệu...</div>
          ) : summary.categories.length === 0 ? (
            <div className="px-6 py-5 text-ink-soft text-[0.92rem]">Chưa có dữ liệu ngân sách.</div>
          ) : (
            <ul className="divide-y divide-[oklch(1_0_0_/_0.06)]">
              {summary.categories.map((b) => (
                <li key={b.categoryId} className="px-6 py-5">
                  <BudgetBar 
                    row={b} 
                    onSave={(val) => updateBudgetMutation.mutate({ categoryId: b.categoryId, amount: val })}
                    onEdit={() => handleOpenEdit(b)}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <p className="text-[0.86rem] text-ink-soft">
          Nhấp vào con số ngân sách để thay đổi trực tiếp.
        </p>
      </section>

      {/* === Section 3: Train === */}
      <section className="space-y-6">
        <SectionTitle eyebrow="iii · train" title="Voice & instructions" />

        {expertsLoading ? (
          <div className="py-8 text-center text-ink-soft font-mono text-xs animate-pulse">Loading assistant settings...</div>
        ) : !moneyExpert ? (
          <div className="py-8 text-center text-vermilion font-mono text-xs">Không tìm thấy cấu hình Trợ lý trong hệ thống.</div>
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b border-[oklch(1_0_0_/_0.04)] pb-3 mb-3">
              <div>
                <CardEyebrow>system prompt</CardEyebrow>
                <span className="font-mono text-[0.7rem] tracking-[0.2em] text-ink-soft">
                  {promptText.length} chars
                </span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-mono text-[0.75rem] uppercase tracking-wider text-ink-soft select-none hover:text-ink transition-colors">
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                  className="rounded border-ink/10 text-vermilion focus:ring-vermilion"
                />
                Hoạt động (Enabled)
              </label>
            </CardHeader>
            <textarea
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              rows={8}
              className={cn(
                'block w-full font-mono text-[0.86rem] leading-[1.55] text-ink',
                'bg-[oklch(1_0_0_/_0.02)] border border-[oklch(1_0_0_/_0.08)]',
                'rounded-[var(--radius-sm)] p-4 resize-none',
                'focus:outline-none focus:border-vermilion',
              )}
            />
            <div className="mt-4 flex items-center justify-end gap-3">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleDiscard}
                disabled={!isChanged || updateExpertMutation.isPending}
              >
                Hủy thay đổi
              </Button>
              <Button 
                variant="seal" 
                size="sm" 
                onClick={() => updateExpertMutation.mutate({ prompt: promptText, isEnabled })}
                isLoading={updateExpertMutation.isPending}
                disabled={!isChanged}
              >
                Lưu cấu hình
              </Button>
            </div>
          </Card>
        )}
      </section>

      <div className="rule font-mono text-[0.65rem] uppercase tracking-[0.2em]">
        <span>cashflow &gt; vibes</span>
      </div>

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-8 space-y-6">
          <div className="space-y-4">
            <h2 className="font-display font-semibold text-[1.4rem]">
              <span className="gradient-text">Chat</span> · Money Agent
            </h2>
            <p className="text-[1rem] leading-[1.65] text-ink-2 max-w-[60ch]">
              Hỏi "Trưởng phòng Tài chính" về các khoản chi gần đây, ngân sách còn lại, hoặc lời khuyên để tiết kiệm hơn trong tháng này.
            </p>
          </div>

          <ChatBox 
            title="Money Advisor Chat"
            placeholder="Ví dụ: Tháng này mình còn bao nhiêu tiền cho ăn uống?"
            expertType="MONEY"
          />
        </div>
        <Marginalia number="01" className="col-span-12 md:col-span-4">
          Money trả lời ngắn, có số. Nó không khen tổng quát — nó khen cụ thể việc đã làm được, và
          đề xuất con số kế tiếp.
        </Marginalia>
      </div>
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-paper/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="absolute inset-0 cursor-pointer" onClick={() => setModalOpen(false)} />
          
          <div className="relative w-full max-w-md bg-paper border border-ink/10 rounded-[var(--radius)] shadow-2xl p-6 overflow-hidden animate-in scale-in duration-200 flex flex-col gap-5 z-10">
            <div className="flex items-center justify-between border-b border-[oklch(1_0_0_/_0.06)] pb-3">
              <h3 className="font-display font-semibold text-[1.25rem] text-ink">
                {modalMode === 'create' ? 'Tạo hạng mục mới' : 'Chỉnh sửa hạng mục'}
              </h3>
              <button 
                onClick={() => setModalOpen(false)} 
                className="text-ink-soft hover:text-vermilion transition-colors cursor-pointer text-lg font-mono"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="text-[0.8rem] text-vermilion bg-vermilion/5 border border-vermilion/20 rounded p-3 font-medium">
                ⚠️ {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div className="col-span-1">
                  <label className="block font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-soft pl-1 mb-1.5">
                    Emoji
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={formIcon}
                    onChange={(e) => setFormIcon(e.target.value)}
                    className="w-full text-center font-sans text-ink rounded-[var(--radius-sm)] h-11 border border-[oklch(1_0_0_/_0.10)] focus:border-vermilion outline-none bg-[oklch(1_0_0_/_0.03)] text-[1.2rem]"
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    label="Tên hạng mục"
                    placeholder="Ví dụ: Ăn uống, Giải trí..."
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Ngân sách (₫)"
                  placeholder="Chưa đặt"
                  type="text"
                  value={formBudgetCap !== '' ? Number(formBudgetCap).toLocaleString('vi-VN') : ''}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, '');
                    setFormBudgetCap(raw === '' ? '' : Number(raw));
                  }}
                />
                <Input
                  label="Tỷ lệ thu nhập (%)"
                  placeholder="Ví dụ: 20"
                  type="number"
                  min={0}
                  max={100}
                  value={formTargetPercent}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormTargetPercent(val === '' ? '' : Number(val));
                  }}
                />
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[oklch(1_0_0_/_0.06)] mt-2">
                <div>
                  {modalMode === 'edit' && !summary.categories.find(c => c.categoryId === selectedCategoryId)?.categoryCode && (
                    <Button 
                      type="button" 
                      variant="danger" 
                      size="sm" 
                      onClick={handleDelete}
                      isLoading={deleteCategoryMutation.isPending}
                    >
                      Xóa hạng mục
                    </Button>
                  )}
                </div>
                
                <div className="flex items-center gap-3">
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setModalOpen(false)}
                  >
                    Hủy
                  </Button>
                  <Button 
                    type="submit" 
                    variant="seal" 
                    size="sm"
                    isLoading={createCategoryMutation.isPending || updateCategoryMutation.isPending}
                  >
                    Lưu lại
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}

function ReportCard({
  label,
  amount,
  hint,
  progress,
  isEditable,
  onSave,
  isNegativeWarning,
}: {
  label: string;
  amount: number;
  hint: string;
  progress?: number;
  isEditable?: boolean;
  onSave?: (val: number) => void;
  isNegativeWarning?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardEyebrow>{label}</CardEyebrow>
      </CardHeader>
      <div className={cn(
        "num leading-none",
        isNegativeWarning 
          ? "text-vermilion" 
          : label === 'remaining' 
            ? "text-moss" 
            : "text-ink"
      )}>
        {isEditable ? (
          <div className="flex items-baseline gap-1">
            <EditableAmount 
              initialValue={amount} 
              onSave={onSave!} 
              className="text-[2.25rem]"
            />
            <span className="text-ink-soft text-[1.1rem]">₫</span>
          </div>
        ) : (
          <>
            <span className="text-[2.25rem]">
              {formatMoney(amount, 'VND', 'vi-VN').replace('₫', '').trim()}
            </span>
            <span className="ml-1 text-ink-soft text-[1.1rem]">₫</span>
          </>
        )}
      </div>
      <p className="mt-3 text-[0.86rem] text-ink-soft">{hint}</p>
      {progress !== undefined && (
        <div className="mt-4 h-1 bg-paper-3 overflow-hidden">
          <div
            className={cn('h-full', progress > 0.85 ? 'bg-vermilion' : 'bg-moss')}
            style={{ width: `${Math.min(100, progress * 100)}%` }}
          />
        </div>
      )}
    </Card>
  );
}

function BudgetBar({ 
  row,
  onSave,
  onEdit,
}: { 
  row: BudgetStatus;
  onSave: (val: number) => void;
  onEdit: () => void;
}) {
  const limit = row.budgetCap || 1; // avoid division by zero
  const pct = row.budgetCap ? Math.min(100, (row.spent / limit) * 100) : 0;
  const over = row.isOverBudget;
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between group">
        <div className="flex items-center gap-2">
          <span className="text-[1.1rem]" role="img" aria-label={row.categoryName}>
            {row.categoryIcon || '📦'}
          </span>
          <span className="font-serif italic text-ink text-[1.05rem]">{row.categoryName}</span>
          {row.categoryId !== 'uncategorized' && (
            <button
              onClick={onEdit}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-0.5 text-ink-soft hover:text-vermilion cursor-pointer"
              title="Chỉnh sửa hạng mục"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          )}
        </div>
        <div className="font-mono text-[0.78rem] text-ink-soft tabular-nums flex items-baseline gap-1">
          <span className={over ? 'text-vermilion' : 'text-ink'}>{formatMoney(row.spent)}</span>
          <span className="text-ink-faint">/</span>
          <EditableAmount 
            initialValue={row.budgetCap || 0} 
            onSave={onSave}
          />
        </div>
      </div>
      {row.budgetCap && (
        <div className="h-1 bg-paper-3 overflow-hidden">
          <div
            className={cn('h-full', over ? 'bg-vermilion' : 'bg-moss')}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}

function EditableAmount({ 
  initialValue, 
  onSave,
  className,
}: { 
  initialValue: number; 
  onSave: (val: number) => void;
  className?: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(initialValue.toString());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const handleSubmit = () => {
    const num = parseFloat(value.replace(/[^0-9]/g, ''));
    if (!isNaN(num)) {
      onSave(num);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSubmit();
    if (e.key === 'Escape') {
      setValue(initialValue.toString());
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleSubmit}
        onKeyDown={handleKeyDown}
        className={cn(
          "bg-transparent border-b border-vermilion outline-none w-[120px] font-mono",
          className
        )}
      />
    );
  }

  return (
    <button 
      onClick={() => setIsEditing(true)}
      className={cn(
        "hover:text-vermilion transition-colors cursor-pointer text-left",
        className
      )}
    >
      {initialValue > 0 ? formatMoney(initialValue) : '(chưa đặt)'}
    </button>
  );
}
