import { cn } from '@/shared/lib/cn';

/**
 * Token — glowing circular badge with cyan→violet aura.
 * Same prop API as v1 (label, size) so existing callers stay intact.
 */
export function WaxSeal({
  label,
  size = 64,
  className,
}: {
  label: string;
  size?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative grid place-items-center rounded-full select-none seal-press',
        'gradient-arc text-paper',
        'font-mono font-medium tracking-wider',
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.22 }}
      aria-label={`Token: ${label}`}
    >
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <linearGradient id="ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="oklch(0.95 0.10 210)" />
            <stop offset="100%" stopColor="oklch(0.85 0.15 295)" />
          </linearGradient>
        </defs>
        <circle
          cx="32"
          cy="32"
          r="30.5"
          fill="none"
          stroke="url(#ring-grad)"
          strokeWidth="1"
          strokeOpacity="0.7"
        />
        <circle
          cx="32"
          cy="32"
          r="27"
          fill="none"
          stroke="oklch(1 0 0 / 0.3)"
          strokeWidth="0.6"
          strokeDasharray="1 3"
        />
      </svg>
      <span className="relative uppercase z-10">{label}</span>
    </div>
  );
}
