import { cn } from '@/shared/lib/cn';
import { Card } from '@/shared/ui/Card';

interface ProjectHealthStatProps {
  label: string;
  value: string | number;
  trend?: string;
  trendType?: 'positive' | 'negative' | 'neutral';
  icon?: React.ReactNode;
}

export function ProjectHealthStat({ label, value, trend, trendType = 'neutral', icon }: ProjectHealthStatProps) {
  return (
    <Card className="p-5 flex flex-col gap-1 border-gradient glass hover:scale-[1.02] transition-transform duration-300">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[0.68rem] uppercase tracking-wider text-ink-soft">{label}</span>
        {icon && <div className="text-vermilion opacity-70">{icon}</div>}
      </div>
      <div className="flex items-baseline gap-3">
        <span className="font-display font-bold text-2xl tracking-tight text-ink">{value}</span>
        {trend && (
          <span className={cn(
            "text-[0.7rem] font-mono",
            trendType === 'positive' ? "text-moss" : trendType === 'negative' ? "text-vermilion" : "text-ink-soft"
          )}>
            {trend}
          </span>
        )}
      </div>
    </Card>
  );
}

interface AiInsightBoxProps {
  title: string;
  insight: string;
  action?: string;
}

export function AiInsightBox({ title, insight, action }: AiInsightBoxProps) {
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-lg)] p-[1px] bg-gradient-to-br from-vermilion/40 via-indigo-quiet/20 to-transparent shadow-glow">
      <div className="bg-paper-2/90 backdrop-blur-xl p-6 rounded-[calc(var(--radius-lg)-1px)] relative z-10">
        <div className="flex items-center gap-3 mb-3">
          <div className="pulse-dot" />
          <h3 className="font-display font-semibold text-lg text-vermilion">{title}</h3>
        </div>
        <p className="text-ink-2 text-[0.95rem] leading-relaxed mb-4">
          {insight}
        </p>
        {action && (
          <div className="flex items-center gap-2 text-[0.8rem] font-mono text-moss-2">
            <span className="w-4 h-[1px] bg-moss-2" />
            {action}
          </div>
        )}
      </div>
    </div>
  );
}

interface TimelineItemProps {
  name: string;
  progress: number;
  daysLeft: number | null;
  status: 'OPEN' | 'CLOSED' | 'ARCHIVED';
}

export function TimelineBar({ name, progress, daysLeft, status }: TimelineItemProps) {
  const isUrgent = daysLeft !== null && daysLeft < 7 && status === 'OPEN';
  
  return (
    <div className="group space-y-2 py-3 px-4 rounded-lg hover:bg-paper-3/30 transition-colors">
      <div className="flex justify-between items-baseline">
        <span className="font-sans font-medium text-sm text-ink group-hover:text-vermilion transition-colors">
          {name}
        </span>
        <span className={cn(
          "font-mono text-[0.7rem] uppercase tracking-wider",
          isUrgent ? "text-vermilion animate-pulse" : "text-ink-soft"
        )}>
          {daysLeft !== null ? `${daysLeft}d left` : 'No date'}
        </span>
      </div>
      <div className="h-1.5 w-full bg-paper-3 rounded-full overflow-hidden">
        <div 
          className={cn(
            "h-full rounded-full transition-all duration-1000 ease-out",
            isUrgent ? "bg-vermilion" : "bg-gradient-to-r from-vermilion to-indigo-quiet"
          )}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
