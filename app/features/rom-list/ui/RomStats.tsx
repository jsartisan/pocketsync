import { formatBytes, formatNumber } from '@/utils/number.utils';

export type RomStatsProps = {
  total: number;
  filtered: number;
  size: number;
  label?: string;
};

export function RomStats({ total, filtered, size, label = 'ROMs' }: RomStatsProps) {
  const count =
    filtered === total
      ? `${formatNumber(total)} ${label}`
      : `Showing ${formatNumber(filtered)} of ${formatNumber(total)} ${label}`;
  return (
    <div className="px-6 pt-0.5 pb-2 text-sm">
      {count}
      {size ? <span className="text-muted-foreground"> ({formatBytes(size)})</span> : null}
    </div>
  );
}
