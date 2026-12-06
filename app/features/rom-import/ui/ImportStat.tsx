import { cn } from 'ui/lib/utils';

export type ImportStatProps = {
  label: string;
  value: number;
  tone: 'success' | 'muted' | 'destructive';
};

const toneClasses: Record<ImportStatProps['tone'], string> = {
  success: 'text-success',
  muted: 'text-foreground',
  destructive: 'text-destructive',
};

/** One count in the import summary row. */
export function ImportStat({ label, value, tone }: ImportStatProps) {
  return (
    <div className="bg-muted/50 flex flex-col gap-0.5 rounded-lg px-3 py-2">
      <span className={cn('text-2xl font-semibold tabular-nums', value > 0 && toneClasses[tone])}>
        {value}
      </span>
      <span className="text-muted-foreground text-xs leading-tight">{label}</span>
    </div>
  );
}
