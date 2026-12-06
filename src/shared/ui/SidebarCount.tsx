import { formatCompactNumber } from '@/utils/number.utils';

export type SidebarCountProps = {
  count?: number;
};

export function SidebarCount({ count }: SidebarCountProps) {
  if (!count) return null;
  return (
    <span className="text-muted-foreground ml-auto text-[11px] tabular-nums">
      {formatCompactNumber(count)}
    </span>
  );
}
