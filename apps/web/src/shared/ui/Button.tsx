import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/shared/lib/cn';

/**
 * AI-console button.
 *  - "seal":   gradient cyan→violet primary CTA, glow on hover
 *  - "ink":    solid filled (foreground)
 *  - "outline": glass-bordered secondary
 *  - "ghost":  text-only with cyan ink-link wipe
 *  - "danger": cyan-violet inverse for destructive
 */
const button = cva(
  'inline-flex items-center justify-center gap-2 font-sans font-medium tracking-tight ' +
    'transition-[transform,background,color,border-color,box-shadow] duration-200 ease-out ' +
    'active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 select-none',
  {
    variants: {
      variant: {
        seal:
          'gradient-arc text-paper border border-transparent ' +
          'shadow-[0_0_0_1px_oklch(0.820_0.150_210/0.4),0_8px_24px_-12px_oklch(0.820_0.150_210/0.6)] ' +
          'hover:shadow-[0_0_0_1px_oklch(0.820_0.150_210/0.6),0_12px_32px_-8px_oklch(0.820_0.150_210/0.8)]',
        ink: 'bg-ink text-paper border border-ink/40 hover:bg-ink-2',
        outline: 'glass text-ink hover:border-[oklch(0.820_0.150_210/0.5)] hover:text-vermilion',
        ghost: 'text-ink-2 hover:text-vermilion ink-link bg-transparent border border-transparent',
        danger:
          'bg-transparent text-vermilion border border-vermilion/40 ' +
          'hover:bg-vermilion-3 hover:border-vermilion',
      },
      size: {
        sm: 'h-8 px-3 text-[0.78rem] rounded-[var(--radius-sm)]',
        md: 'h-10 px-4 text-[0.88rem] rounded-[var(--radius-sm)]',
        lg: 'h-12 px-6 text-[0.95rem] rounded-[var(--radius)]',
      },
    },
    defaultVariants: { variant: 'ink', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, isLoading, children, ...props }, ref) => (
    <button 
      ref={ref} 
      disabled={isLoading || props.disabled}
      className={cn(button({ variant, size }), className)} 
      {...props}
    >
      {isLoading ? (
        <span className="flex items-center gap-1.5 justify-center">
          <svg className="animate-spin h-3.5 w-3.5 text-current" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span>{children}</span>
        </span>
      ) : children}
    </button>
  ),
);
Button.displayName = 'Button';
