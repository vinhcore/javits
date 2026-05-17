import { Link } from 'react-router-dom';
import { Card, CardEyebrow, CardHeader, CardTitle } from '@/shared/ui/Card';
import { Marginalia } from '@/shared/ui/Marginalia';
import { WaxSeal } from '@/shared/ui/WaxSeal';
import { cn } from '@/shared/lib/cn';
import { EXPERTS, type ExpertProfile } from './mock';
import { useTranslation } from 'react-i18next';

const accentDot: Record<ExpertProfile['accent'], string> = {
  vermilion: 'bg-vermilion',
  moss: 'bg-moss',
  ochre: 'bg-ochre',
  indigo: 'bg-indigo-quiet',
};

const accentText: Record<ExpertProfile['accent'], string> = {
  vermilion: 'text-vermilion',
  moss: 'text-moss',
  ochre: 'text-ochre',
  indigo: 'text-indigo-quiet',
};

export function ExpertsLobbyPage() {
  const { t } = useTranslation();

  return (
    <article className="space-y-16">
      <header className="grid grid-cols-12 gap-6 items-end">
        <div className="col-span-12 md:col-span-9">
          <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-vermilion mb-4">
            <span className="pulse-dot" /> {t('experts.lobby_eyebrow', 'directory · departments')}
          </div>
          <h1 className="font-display font-semibold text-[clamp(2.25rem,5.5vw,4.25rem)] leading-[1] tracking-[-0.025em]">
            {t('experts.lobby_title', 'Your ')}
            <span className="gradient-text">{t('experts.lobby_title_company', 'company')}</span>
            {t('experts.lobby_title_2', ', of one.')}
          </h1>
          <p className="mt-5 font-sans text-[1.05rem] leading-relaxed text-ink-2 max-w-[60ch]">
            {t(
              'experts.lobby_intro',
              'Four built-in advisors. Each carries its own voice, its own specialty, and a knowledge file you can teach. Open a department to review, retune, or simply listen in.',
            )}
          </p>
        </div>

        <div className="col-span-12 md:col-span-3 flex md:justify-end">
          <WaxSeal label="dept·iv" size={92} />
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {EXPERTS.map((exp) => (
          <Link
            key={exp.type}
            to={`/experts/${exp.type}`}
            className="group block focus:outline-none"
          >
            <Card className="h-full transition-transform duration-200 group-hover:-translate-y-0.5">
              <CardHeader>
                <CardEyebrow>
                  <span className="font-mono text-[0.6rem] tracking-[0.22em] text-ink-faint mr-1">
                    {exp.routeSection}
                  </span>
                  <span>
                    {t('experts.department', 'department')} ·{' '}
                    {t(`experts.${exp.type}_name`, exp.name).toLowerCase()}
                  </span>
                </CardEyebrow>
                <span
                  className={cn(
                    'font-mono text-[0.62rem] uppercase tracking-[0.22em]',
                    accentText[exp.accent],
                  )}
                >
                  {exp.monogram}
                </span>
              </CardHeader>

              <CardTitle className="!text-[1.65rem] flex items-center gap-3">
                <span
                  className={cn('inline-block h-2 w-2 rounded-full', accentDot[exp.accent])}
                  aria-hidden
                />
                {t(`experts.${exp.type}_name`, exp.name)}
              </CardTitle>

              <p className="mt-2 text-[0.84rem] text-ink-soft font-mono uppercase tracking-[0.14em]">
                {t(`experts.${exp.type}_domain`, exp.domain)}
              </p>

              <blockquote className="mt-5 font-serif italic text-[1.02rem] leading-[1.6] text-ink-2 border-l-2 border-[oklch(1_0_0_/_0.12)] pl-4">
                {t(`experts.${exp.type}_quote`, exp.sampleQuote)}
              </blockquote>

              <div className="mt-6 flex items-center justify-between">
                <span className="text-[0.84rem] text-ink-soft">
                  {t(`experts.${exp.type}_tagline`, exp.voiceTagline)}
                </span>
                <span className="font-mono text-[0.7rem] tracking-[0.2em] text-ink-soft group-hover:text-vermilion transition-colors">
                  {t('experts.enter', 'enter →')}
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </section>

      <div className="rule font-mono text-[0.65rem] uppercase tracking-[0.2em]">
        <span>{t('experts.trainable', 'each one trainable')}</span>
      </div>

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 md:col-span-8 space-y-4">
          <h2 className="font-display font-semibold text-[1.4rem]">
            <span className="gradient-text">{t('experts.why', 'Why')}</span>{' '}
            {t('experts.why_subtitle', '· four voices, not one.')}
          </h2>
          <p className="text-[1rem] leading-[1.65] text-ink-2 max-w-[60ch]">
            {t(
              'experts.why_desc',
              'A single AI told to do everything ends up sounding like nothing. Money should sound like a quiet CFO. PM should sound like a founder cutting scope. Habit should celebrate the streak. Concierge ties them together at the start and end of each day. Train each voice — they read from the same shared ledger.',
            )}
          </p>
        </div>
        <Marginalia number="01" className="col-span-12 md:col-span-4">
          {t(
            'experts.why_marginalia',
            "A company of one still benefits from departments. The boundaries aren't bureaucracy — they're how a single mind keeps multiple standards honest.",
          )}
        </Marginalia>
      </div>
    </article>
  );
}
