import { Card, CardEyebrow, CardHeader, CardTitle } from '@/shared/ui/Card';
import { Marginalia } from '@/shared/ui/Marginalia';
import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/lib/cn';
import { BackTrail, SectionTitle } from './ExpertChrome';
import { EXPERTS, MOCK_LATEST_DIGEST, MOCK_PING_SCHEDULE } from './mock';
import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';

interface DbExpert {
  id: string;
  type: 'MONEY' | 'GOAL_HABIT' | 'PM' | 'CONCIERGE' | 'CUSTOM';
  name: string;
  prompt: string;
  isEnabled: boolean;
  isBuiltin: boolean;
}

const expert = EXPERTS.find((e) => e.type === 'concierge')!;

const expertLabel: Record<string, string> = {
  money: 'money',
  'goal-habit': 'goal-habit',
  pm: 'pm',
  concierge: 'concierge',
};

const expertDot: Record<string, string> = {
  money: 'bg-vermilion',
  'goal-habit': 'bg-moss',
  pm: 'bg-ochre',
  concierge: 'bg-indigo-quiet',
};

export function ConciergeExpertPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { data: expertsData, isLoading: expertsLoading } = useQuery({
    queryKey: ['experts'],
    queryFn: () => api.get<{ experts: DbExpert[] }>('/api/v1/experts'),
  });

  const conciergeExpert = expertsData?.experts.find(e => e.type === 'CONCIERGE');

  const [promptText, setPromptText] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);

  useEffect(() => {
    if (conciergeExpert) {
      setPromptText(conciergeExpert.prompt);
      setIsEnabled(conciergeExpert.isEnabled);
    }
  }, [conciergeExpert]);

  const updateExpertMutation = useMutation({
    mutationFn: (vars: { prompt: string; isEnabled: boolean }) =>
      api.patch(`/api/v1/experts/${conciergeExpert!.id}`, vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['experts'] });
    },
  });

  const isChanged = conciergeExpert && (promptText !== conciergeExpert.prompt || isEnabled !== conciergeExpert.isEnabled);

  const handleDiscard = () => {
    if (conciergeExpert) {
      setPromptText(conciergeExpert.prompt);
      setIsEnabled(conciergeExpert.isEnabled);
    }
  };


  return (
    <article className="space-y-16">
      <BackTrail />

      <header className="grid grid-cols-12 gap-6 items-end">
        <div className="col-span-12 md:col-span-9">
          <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-vermilion mb-4">
            <span className="pulse-dot" /> {t('experts.department', 'department')} ·{' '}
            {expert.routeSection} · {t('experts.concierge_name', 'concierge')}
          </div>
          <h1 className="font-display font-semibold text-[clamp(2.25rem,5.5vw,4.25rem)] leading-[1] tracking-[-0.025em]">
            <span className="gradient-text">{t('experts.concierge_name', 'Concierge')}</span>.
          </h1>
          <p className="mt-5 font-sans text-[1.05rem] leading-relaxed text-ink-2 max-w-[60ch]">
            {t('experts.concierge_tagline', expert.voiceTagline)}{' '}
            {t(
              'experts.concierge_desc',
              'Mở lời sáng & tối, đọc dữ liệu của 3 phòng ban kia, cô đọng thành 1 đoạn ngắn — và là fallback khi câu hỏi không thuộc rõ ai.',
            )}
          </p>
          <blockquote className="mt-6 font-serif italic text-[1.05rem] leading-[1.6] text-ink-2 border-l-2 border-indigo-quiet pl-4 max-w-[60ch]">
            {t('experts.concierge_quote', expert.sampleQuote)}
          </blockquote>
        </div>
      </header>

      {/* === Section 1: Schedule === */}
      <section className="space-y-6">
        <SectionTitle
          eyebrow={t('experts.schedule_eyebrow', 'i · schedule')}
          title={t('experts.concierge_schedule_title', 'When Concierge speaks')}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardEyebrow>{t('experts.morning_ping', 'morning ping')}</CardEyebrow>
            </CardHeader>
            <CardTitle className="!text-[2.5rem] num text-ink">
              {MOCK_PING_SCHEDULE.morningTime}
            </CardTitle>
            <p className="mt-3 text-[0.92rem] text-ink-soft">
              {t(
                'experts.morning_ping_desc',
                'Greets & previews today: ledger summary, habit due, top 3 project tasks.',
              )}
            </p>
          </Card>

          <Card>
            <CardHeader>
              <CardEyebrow>{t('experts.evening_ping', 'evening ping')}</CardEyebrow>
            </CardHeader>
            <CardTitle className="!text-[2.5rem] num text-ink">
              {MOCK_PING_SCHEDULE.eveningTime}
            </CardTitle>
            <p className="mt-3 text-[0.92rem] text-ink-soft">
              {t(
                'experts.evening_ping_desc',
                'Recaps: spent today, streak movement, projects shipped — and a reflective hook.',
              )}
            </p>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardEyebrow>{t('experts.anti_spam', 'anti-spam rules')}</CardEyebrow>
          </CardHeader>
          <ul className="space-y-3 text-[0.94rem] text-ink-2">
            <li className="flex items-baseline gap-3">
              <span className="font-mono text-[0.66rem] uppercase tracking-[0.18em] text-ink-faint w-24 shrink-0">
                {t('experts.quiet_hours', 'quiet hours')}
              </span>
              <span>
                <span className="num text-ink">{MOCK_PING_SCHEDULE.quietHoursStart}</span> →{' '}
                <span className="num text-ink">{MOCK_PING_SCHEDULE.quietHoursEnd}</span> —{' '}
                {t(
                  'experts.quiet_hours_desc',
                  'no proactive ping in this window (TZ: user local).',
                )}
              </span>
            </li>
            <li className="flex items-baseline gap-3">
              <span className="font-mono text-[0.66rem] uppercase tracking-[0.18em] text-ink-faint w-24 shrink-0">
                {t('experts.cooldown', 'cooldown')}
              </span>
              <span>
                <span className="num text-ink">{MOCK_PING_SCHEDULE.cooldownMinutes}</span>{' '}
                {t(
                  'experts.cooldown_desc',
                  'minutes after the last Concierge message before the next one.',
                )}
              </span>
            </li>
            <li className="flex items-baseline gap-3">
              <span className="font-mono text-[0.66rem] uppercase tracking-[0.18em] text-ink-faint w-24 shrink-0">
                {t('experts.skip_rule', 'skip rule')}
              </span>
              <span>
                {t(
                  'experts.skip_rule_desc',
                  'If user interacted in the last hour, skip the next scheduled ping (assumed: already engaged).',
                )}
              </span>
            </li>
          </ul>
        </Card>

        <p className="text-[0.86rem] text-ink-soft">
          {t('experts.schedule_note_1', 'Editable schedule + skip rules ship in ')}
          <code className="font-mono text-ink">/api/cron/concierge/tick</code>{' '}
          {t('experts.schedule_note_2', '(Phase 1 · S2).')}
        </p>
      </section>

      {/* === Section 2: Latest digest === */}
      <section className="space-y-6">
        <SectionTitle
          eyebrow={t('experts.digest_eyebrow', 'ii · latest digest')}
          title={t('experts.digest_title', 'What the bot would have sent')}
        />

        <Card>
          <CardHeader>
            <CardEyebrow>{t('experts.preview', 'preview · this morning, 07:00')}</CardEyebrow>
            <span className="font-mono text-[0.7rem] tracking-[0.2em] text-ink-soft">
              {MOCK_LATEST_DIGEST.length} {t('experts.sources', 'sources')}
            </span>
          </CardHeader>
          <ul className="space-y-4">
            {MOCK_LATEST_DIGEST.map((entry) => (
              <li key={entry.expert + entry.line} className="flex items-baseline gap-3">
                <span
                  className={cn(
                    'inline-block h-2 w-2 rounded-full mt-2 shrink-0',
                    expertDot[entry.expert],
                  )}
                  aria-hidden
                />
                <div className="flex-1">
                  <span className="font-mono text-[0.62rem] uppercase tracking-[0.22em] text-ink-faint mr-2">
                    {expertLabel[entry.expert]}
                  </span>
                  <span className="font-serif italic text-ink text-[1.02rem] leading-[1.55]">
                    {entry.line}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      {/* === Section 3: Train === */}
      <section className="space-y-6">
        <SectionTitle
          eyebrow={t('experts.train_eyebrow', 'iii · train')}
          title={t('experts.train_title', 'Voice & instructions')}
        />

        {expertsLoading ? (
          <div className="py-8 text-center text-ink-soft font-mono text-xs animate-pulse">Loading assistant settings...</div>
        ) : !conciergeExpert ? (
          <div className="py-8 text-center text-vermilion font-mono text-xs">Không tìm thấy cấu hình Trợ lý trong hệ thống.</div>
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between border-b border-[oklch(1_0_0_/_0.04)] pb-3 mb-3">
              <div>
                <CardEyebrow>{t('experts.system_prompt', 'system prompt')}</CardEyebrow>
                <span className="font-mono text-[0.7rem] tracking-[0.2em] text-ink-soft">
                  {promptText.length} {t('experts.chars', 'chars')}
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
                {t('experts.discard', 'Discard')}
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
        <span>{t('experts.open_close', 'open the day, close the day')}</span>
      </div>

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-8 space-y-4">
          <h2 className="font-display font-semibold text-[1.4rem]">
            <span className="gradient-text">{t('experts.coach', 'Coach')}</span> ·{' '}
            {t('experts.concierge_name', 'Concierge')}
          </h2>
          <p className="text-[1rem] leading-[1.65] text-ink-2 max-w-[60ch]">
            {t(
              'experts.concierge_coach_1',
              'User pattern: trả lời tin Concierge tối nhanh hơn sáng (median ',
            )}
            <span className="num text-ink">3</span> {t('experts.concierge_coach_2', 'phút vs ')}
            <span className="num text-ink">42</span>{' '}
            {t(
              'experts.concierge_coach_3',
              'phút). Đề xuất: dồn câu hỏi mở (reflective) vào ping tối, ping sáng giữ ngắn — ',
            )}
            <span className="text-vermilion font-medium">
              {t('experts.facts_only', 'facts only')}
            </span>
            .
          </p>
        </div>
        <Marginalia number="01" className="col-span-12 md:col-span-4">
          {t(
            'experts.concierge_marginalia',
            'Concierge không có domain riêng — domain của nó là biên giới giữa các phòng ban kia. Khi 3 expert chỉ thấy phần của mình, Concierge thấy bức tranh.',
          )}
        </Marginalia>
      </div>
    </article>
  );
}
