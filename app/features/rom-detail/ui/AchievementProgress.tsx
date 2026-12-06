import { IconCrown, IconTrophy } from '@tabler/icons-react';
import { Icon } from 'ui/components/Icon';
import { Skeleton } from 'ui/components/Skeleton';
import { cn } from 'ui/lib/utils';

export type AchievementProgressProps = {
  total?: number;
  numSoftcore?: number;
  numHardcore?: number;
  loading: boolean;
  className?: string;
};

const formatter = new Intl.NumberFormat('en-US');

function hasValidCounts({ total, numSoftcore, numHardcore }: AchievementProgressProps) {
  if (total === undefined || numSoftcore === undefined || numHardcore === undefined) return false;
  return isFinite(total) && isFinite(numHardcore) && isFinite(numSoftcore);
}

/** "N of M achievements" over a bar split into softcore and hardcore unlocks. */
export function AchievementProgress(props: AchievementProgressProps) {
  const { total, numSoftcore = 0, numHardcore = 0, loading, className } = props;
  if (loading) {
    return (
      <div className={cn('flex flex-col gap-3', className)}>
        <Skeleton className="h-3.5 w-50" />
        <Skeleton className="h-9.5 w-full" />
      </div>
    );
  }
  if (!hasValidCounts(props)) return null;

  const percent = (num: number) => (total ? Math.floor((num / total) * 100) : 0);
  const segments = [
    { label: 'Softcore', className: 'bg-info', icon: IconTrophy, value: percent(numSoftcore) },
  ];
  if (numHardcore > 0) {
    segments.push({
      label: 'Hardcore',
      className: 'bg-warning',
      icon: IconCrown,
      value: percent(numHardcore),
    });
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="text-muted-foreground text-sm leading-none">
        <strong>{formatter.format(numSoftcore + numHardcore)}</strong> of{' '}
        <strong>{formatter.format(total ?? 0)}</strong> achievements
      </div>
      <div className="flex flex-col gap-2">
        <div className="bg-secondary flex h-2 w-full overflow-hidden rounded-full">
          {segments.map((segment) => (
            <div
              key={segment.label}
              className={cn('h-full', segment.className)}
              style={{ width: `${segment.value}%` }}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-xs">
          {segments.map((segment) => (
            <span key={segment.label} className="inline-flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', segment.className)} />
              <Icon icon={segment.icon} size="xxs" />
              {segment.label} ({segment.value}%)
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
