import { Link } from 'react-router-dom';
import { type ReactNode } from 'react';

/**
 * Auth layout — split-screen with neon left panel + clean right form.
 */
export function AuthLayout({
  eyebrow,
  title,
  intro,
  footer,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  intro: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
      {/* Left column — display panel with neon mesh */}
      <aside className="relative hidden lg:flex flex-col justify-between p-12 xl:p-16 border-r border-[oklch(1_0_0_/_0.06)] overflow-hidden">
        {/* Ambient cyan/violet glow blobs */}
        <div
          aria-hidden
          className="absolute -top-32 -left-32 h-[420px] w-[420px] rounded-full blur-3xl opacity-40 gradient-arc"
        />
        <div
          aria-hidden
          className="absolute -bottom-32 right-0 h-[360px] w-[360px] rounded-full blur-3xl opacity-30"
          style={{ background: 'oklch(0.720 0.180 295)' }}
        />

        <Link
          to="/"
          className="relative flex items-center gap-2.5 font-display font-semibold text-[1.05rem] tracking-tight text-ink"
        >
          <span className="block h-2.5 w-2.5 rounded-full gradient-arc shadow-[0_0_12px_oklch(0.820_0.150_210/0.7)]" />
          javits<span className="gradient-text">.07</span>
        </Link>

        <div className="relative ink-rise space-y-6">
          <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.22em] text-vermilion">
            <span className="pulse-dot" /> session · {eyebrow}
          </div>
          <h1 className="font-display font-semibold text-[clamp(2.75rem,6.5vw,4.75rem)] leading-[0.98] tracking-[-0.025em]">
            {title}
          </h1>
          <p className="font-sans text-[1.05rem] leading-relaxed text-ink-2 max-w-[40ch]">
            {intro}
          </p>
        </div>

        <div className="relative font-mono text-[0.68rem] uppercase tracking-[0.18em] text-ink-faint inline-flex items-center gap-2">
          <span className="pulse-dot" /> ai second brain · {new Date().getFullYear()}
        </div>
      </aside>

      {/* Right column — form */}
      <main className="flex items-center justify-center p-8 sm:p-12">
        <div className="w-full max-w-[420px] ink-rise space-y-7">
          {/* Mobile masthead */}
          <Link
            to="/"
            className="lg:hidden inline-flex items-center gap-2 font-display font-semibold text-[1.1rem]"
          >
            <span className="block h-2 w-2 rounded-full gradient-arc" />
            javits<span className="gradient-text">.07</span>
          </Link>
          {children}
          <div className="rule font-mono text-[0.65rem] uppercase tracking-[0.18em]">
            <span>or</span>
          </div>
          <p className="text-[0.86rem] text-ink-soft">{footer}</p>
        </div>
      </main>
    </div>
  );
}
