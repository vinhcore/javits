import { cn } from '@/shared/lib/cn';

/**
 * TallyMarks — render `count` as hand-drawn tally bars (groups of 5).
 * Used for habit streak counter — feels physical, like marking a notebook.
 *
 * Visual: ‖‖‖‖̸  ‖‖‖‖̸  ‖‖‖
 */
export function TallyMarks({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  const groupsOfFive = Math.floor(count / 5);
  const remainder = count % 5;
  const groups: number[] = [];
  for (let i = 0; i < groupsOfFive; i++) groups.push(5);
  if (remainder > 0) groups.push(remainder);

  // Cap visible groups (e.g. > 10 groups → show "50 + ‖‖" to avoid wall of marks)
  const MAX_GROUPS = 10;
  const visible = groups.slice(-MAX_GROUPS);
  const hidden = groups.length - visible.length;

  return (
    <div className={cn('inline-flex items-end gap-2 text-ink', className)}>
      {hidden > 0 && <span className="num text-sm text-ink-soft mr-1">{hidden * 5}+</span>}
      {visible.map((n, i) => (
        <TallyGroup key={i} n={n} />
      ))}
    </div>
  );
}

function TallyGroup({ n }: { n: number }) {
  // 4 vertical strokes; on 5th, a diagonal slash crosses them.
  return (
    <svg viewBox="0 0 30 24" width="30" height="24" className="overflow-visible" aria-hidden>
      <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none">
        {[0, 1, 2, 3].map((i) =>
          i < n ? (
            <line
              key={i}
              x1={4 + i * 6 + (i % 2) * 0.6}
              y1={2 + (i % 2) * 0.4}
              x2={4 + i * 6}
              y2={22}
            />
          ) : null,
        )}
        {n >= 5 && <line x1={1} y1={20} x2={26} y2={4} strokeWidth="1.4" />}
      </g>
    </svg>
  );
}
