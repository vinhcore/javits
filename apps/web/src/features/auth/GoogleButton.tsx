/**
 * Continue with Google — full-width pill that hands off to the backend's
 * /auth/google start route. Uses real fetch redirect (window.location)
 * because the OAuth flow is server-driven.
 */
export function GoogleButton({ label = 'Continue with Google' }: { label?: string }) {
  const apiBase =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:3001';

  return (
    <a
      href={`${apiBase}/api/v1/auth/google`}
      className={
        'group relative inline-flex items-center justify-center gap-3 ' +
        'h-11 w-full px-4 rounded-[var(--radius-sm)] ' +
        'glass border-[oklch(1_0_0_/_0.12)] ' +
        'text-ink hover:text-vermilion font-medium text-[0.92rem] ' +
        'transition-[border-color,color,box-shadow,transform] duration-200 ' +
        'hover:border-[oklch(0.820_0.150_210/0.45)] ' +
        'hover:shadow-[0_0_0_1px_oklch(0.820_0.150_210/0.25),0_8px_24px_-12px_oklch(0.820_0.150_210/0.4)] ' +
        'active:translate-y-px'
      }
    >
      <GoogleMark />
      <span>{label}</span>
    </a>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden focusable="false">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84c-.21 1.13-.84 2.08-1.79 2.72v2.26h2.9c1.7-1.56 2.69-3.87 2.69-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.83.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.96v2.34A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.96 10.7A5.4 5.4 0 0 1 3.66 9c0-.59.1-1.16.27-1.7V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3-2.34z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58A9 9 0 0 0 9 0 9 9 0 0 0 .96 4.96l3 2.34C4.66 5.17 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}
