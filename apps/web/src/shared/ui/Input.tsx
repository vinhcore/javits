import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/**
 * Glass input — soft surface, cyan focus ring.
 */
export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  label?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, label, ...props }, ref) => (
    <div className="space-y-1.5">
      {label && (
        <label className="block font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-soft pl-1">
          {label}
        </label>
      )}
      <input
        ref={ref}
        className={cn(
          'w-full font-sans text-ink rounded-[var(--radius-sm)]',
          'h-11 px-3.5 py-2 text-[0.95rem]',
          'bg-[oklch(1_0_0_/_0.03)] border transition-[border-color,box-shadow] duration-200 outline-none',
          invalid
            ? 'border-[oklch(0.7_0.18_25)] text-[oklch(0.85_0.16_25)]'
            : 'border-[oklch(1_0_0_/_0.10)] focus:border-vermilion focus:shadow-[0_0_0_3px_oklch(0.820_0.150_210/0.18)]',
          'placeholder:text-ink-soft',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className,
        )}
        {...props}
      />
    </div>
  ),
);
Input.displayName = 'Input';
