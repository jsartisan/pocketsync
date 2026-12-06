import { cn } from 'ui/lib/utils';

import type { SystemCode } from '@/types/system';
import { getSystemColor } from '@/utils/system.utils';
import { getSystemAbbreviation, getSystemDisplayName } from '@/utils/systems';

export type SystemBadgeProps = {
  code: SystemCode;
  className?: string;
};

export function SystemBadge({ code, className }: SystemBadgeProps) {
  return (
    <span
      title={getSystemDisplayName(code)}
      style={{ backgroundColor: getSystemColor(code) }}
      className={cn(
        'inline-block w-9 shrink-0 rounded-sm px-0.5 text-center text-[9px] leading-4 font-bold tracking-wide text-white/85 opacity-85 shadow-xs select-none',
        className
      )}
    >
      {getSystemAbbreviation(code)}
    </span>
  );
}
