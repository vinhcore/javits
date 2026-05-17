import { type HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/**
 * Glass card — translucent panel on the dark mesh.
 * Hover lifts border opacity; focus-within gets cyan accent.
 */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'glass relative',
        'rounded-[var(--radius)] shadow-[var(--shadow-paper)]',
        'p-6 transition-[border-color,box-shadow] duration-300',
        'hover:border-[oklch(1_0_0_/_0.14)]',
        'focus-within:border-[var(--color-vermilion)]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('mb-4 flex items-baseline justify-between gap-4', className)} {...props} />
  );
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2 className={cn('font-display text-[1.5rem] leading-tight text-ink', className)} {...props} />
  );
}

export function CardEyebrow({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.18em] text-ink-soft',
        className,
      )}
      {...props}
    >
      <span className="pulse-dot" aria-hidden />
      {children}
    </div>
  );
}
