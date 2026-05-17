import { useAuthStore } from '@/shared/lib/auth-store';
import { Card, CardEyebrow, CardHeader, CardTitle } from '@/shared/ui/Card';
import { Marginalia } from '@/shared/ui/Marginalia';
import { TallyMarks } from '@/shared/ui/TallyMarks';
import { WaxSeal } from '@/shared/ui/WaxSeal';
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

/**
 * Dashboard ("Today") — editorial first page of the volume.
 * Three movements:
 *   1. Date stamp + greeting (oversized italic)
 *   2. Today's reckoning (3 cards: streak, ledger today, focus)
 *   3. Marginalia: AI coach observation (placeholder until coach module live)
 */
export function DashboardPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const today = new Date();
  const day = today.getDate().toString().padStart(2, '0');
  const month = today.toLocaleString('en-GB', { month: 'short' }).toUpperCase();
  const greetingName = user?.name?.split(' ')[0] ?? 'friend';

  const money = useQuery({
    queryKey: ['money', 'summary'],
    queryFn: () => api.get<MoneySummary>('/api/v1/money/summary'),
  });

  return (
    <article className="space-y-16 pb-20">
      {/* === Movement 1: masthead === */}
      <header className="grid grid-cols-12 gap-6 items-end">
        <div className="col-span-12 md:col-span-9">
          <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-vermilion mb-4">
            <span className="pulse-dot" /> {t('dashboard.session_today', 'session · today')}
          </div>
          <h1 className="font-display font-semibold text-[clamp(2.25rem,5.5vw,4.25rem)] leading-[1] tracking-[-0.025em]">
            {t('dashboard.good_evening', 'Good evening,')}&nbsp;
            <span className="gradient-text">{greetingName}</span>.
          </h1>
          <p className="mt-5 font-sans text-[1.05rem] leading-relaxed text-ink-2 max-w-[60ch]">
            {t(
              'dashboard.intro_text',
              'One small entry compounds. Your AI coach is watching the patterns, not the volume — show up, the system handles the rest.',
            )}
          </p>
        </div>

        <div className="col-span-12 md:col-span-3 flex md:justify-end">
          <WaxSeal label={`${day}·${month}`} size={92} />
        </div>
      </header>

      {/* === Movement 2: today's reckoning === */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardEyebrow>{t('dashboard.streak_eyebrow', 'streak — daily writing')}</CardEyebrow>
          </CardHeader>
          <CardTitle className="!text-[2.5rem] num text-ink mb-3">
            <span className="seal-press inline-block">12</span>
            <span className="ml-1 font-display italic text-ink-soft text-[1.5rem]">
              {t('dashboard.days', 'days')}
            </span>
          </CardTitle>
          <TallyMarks count={12} className="text-ink" />
          <p className="mt-4 text-[0.92rem] text-ink-soft">
            {t(
              'dashboard.streak_desc',
              "Two more entries this week and you'll cross your previous best.",
            )}
          </p>
        </Card>

        <Card>
          <CardHeader>
            <CardEyebrow>{t('dashboard.ledger_eyebrow', 'ledger — monthly progress')}</CardEyebrow>
          </CardHeader>
          <div className="space-y-4">
            <div className="num text-ink leading-none">
              <span className="text-[2.5rem]">
                {money.isLoading ? '...' : formatMoney(money.data?.totalSpent ?? 0)}
              </span>
              <span className="text-ink-soft text-[1rem] ml-2">
                / {money.isLoading ? '...' : formatMoney(money.data?.totalBudget ?? 0)}
              </span>
            </div>
            
            <div className="h-2 bg-paper-3 rounded-full overflow-hidden">
              <div 
                className={cn(
                  "h-full transition-all duration-700",
                  (money.data?.totalSpent ?? 0) > (money.data?.totalBudget ?? 0) ? "bg-vermilion" : "bg-ink"
                )}
                style={{ width: `${Math.min(((money.data?.totalSpent ?? 0) / (money.data?.totalBudget ?? 1)) * 100, 100)}%` }}
              />
            </div>

            <p className="text-[0.85rem] text-ink-soft">
              {money.data?.todayTotal
                ? `Today: ${formatMoney(money.data.todayTotal)}`
                : t('dashboard.ledger_nothing', 'Nothing recorded yet.')}
            </p>

            <Link
              to="/expenses"
              className="inline-flex items-baseline gap-2 ink-link text-ink hover:text-vermilion"
            >
              <span>{t('dashboard.open_ledger', 'Open the ledger')}</span>
              <span className="font-mono text-[0.7rem] tracking-[0.2em]">→</span>
            </Link>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardEyebrow>{t('dashboard.focus_eyebrow', 'focus — this week')}</CardEyebrow>
          </CardHeader>
          <CardTitle className="!text-[1.4rem]">
            {t('dashboard.focus_title', 'Ship the bot.')}
          </CardTitle>
          <p className="mt-3 text-[0.92rem] text-ink-soft">
            {t('dashboard.focus_desc', 'Three sessions of 90 minutes. No more, no less.')}
          </p>
          <div className="mt-5 flex items-center gap-2">
            <div className="h-1 flex-1 bg-paper-3 overflow-hidden">
              <div className="h-full bg-moss" style={{ width: '33%' }} />
            </div>
            <span className="num text-[0.78rem] text-ink-soft">1/3</span>
          </div>
        </Card>
      </section>

      {/* === Telegram link === */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <ConnectTelegram />
        </div>
      </section>

      {/* === Editorial divider === */}
      <div className="rule font-mono text-[0.65rem] uppercase tracking-[0.2em]">
        <span>{t('dashboard.signal_noise', 'signal > noise')}</span>
      </div>

      {/* === Movement 3: AI Chat Interaction === */}
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-8 space-y-6">
          <div className="space-y-4">
            <h2 className="font-display font-semibold text-[1.4rem]">
              <span className="gradient-text">{t('dashboard.coach', 'Javits Assistant')}</span>{' '}
              · {t('dashboard.live_chat', 'trao đổi trực tiếp')}
            </h2>
            <p className="text-[1rem] leading-[1.65] text-ink-2 max-w-[60ch]">
              Hỏi bất kỳ điều gì về chi tiêu tháng này, các thói quen đang theo dõi, hoặc nhờ Javits lên kế hoạch dự án mới cho bạn.
            </p>
          </div>
          
          <ChatBox 
            title="Chat with Javits"
            placeholder="Bạn muốn hỏi gì về tài chính hay mục tiêu?"
          />
        </div>

        <Marginalia number="01" className="col-span-12 md:col-span-4 self-start">
          {t(
            'dashboard.marginalia_1',
            "The point of the streak isn't the streak. It's the proof, kept honest in a system you can't quietly lie to.",
          )}
          <div className="mt-8 pt-8 border-t border-ink/5">
            <p className="text-[0.85rem] leading-relaxed text-ink-soft italic">
              "Money trả lời ngắn, có số. Goal trả lời dựa trên thói quen. PM giúp bạn gỡ rối dự án."
            </p>
          </div>
        </Marginalia>
      </div>
    </article>
  );
}
