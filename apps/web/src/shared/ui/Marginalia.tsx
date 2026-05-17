import { type HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/**
 * Marginalia — italic sidenote in the page margin (signature element).
 * Use for: AI coach observations, contextual hints, footnote-style asides.
 *
 * Pair với layout 12-col: place trong col 10-12 trên desktop;
 * inline italic block trên mobile.
 */
export function Marginalia({
  number,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLElement> & { number?: number | string }) {
  return (
    <aside className={cn('marginalia relative pl-4 max-w-[16rem]', className)} {...props}>
      {number !== undefined && (
        <span
          aria-hidden
          className="absolute -left-3 top-0 font-mono text-[0.65rem] text-vermilion uppercase tracking-[0.2em]"
        >
          {number}.
        </span>
      )}
      {children}
    </aside>
  );
}
