import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="min-h-screen grid place-items-center px-6">
      <div className="text-center max-w-md ink-rise">
        <div className="font-mono text-[0.7rem] uppercase tracking-[0.25em] text-vermilion mb-4">
          errata · page not found
        </div>
        <h1 className="font-display text-[clamp(3rem,9vw,6rem)] leading-none">
          <em>404</em>
        </h1>
        <p className="mt-6 font-serif italic text-ink-soft">
          This page seems torn from the volume. Likely an old reference, or a chapter we haven't
          bound yet.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-baseline gap-2 ink-link text-ink hover:text-vermilion"
        >
          <span className="font-mono text-[0.7rem] uppercase tracking-[0.22em]">←</span>
          <span>Back to today</span>
        </Link>
      </div>
    </div>
  );
}
