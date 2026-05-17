import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function BackTrail() {
  const { t } = useTranslation();
  return (
    <Link
      to="/experts"
      className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-ink-soft hover:text-vermilion transition-colors"
    >
      <span>←</span>
      <span>{t('experts.back', 'back to directory')}</span>
    </Link>
  );
}

export function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="space-y-1">
      <div className="font-mono text-[0.68rem] uppercase tracking-[0.2em] text-ink-soft">
        {eyebrow}
      </div>
      <h2 className="font-display font-semibold text-[1.6rem] tracking-tight">{title}</h2>
    </div>
  );
}
