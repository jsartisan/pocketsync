import { cn } from 'ui/lib/utils';

import type { Rom } from '@/types/rom';
import { formatBytes } from '@/utils/number.utils';
import { getSystemDisplayName } from '@/utils/systems';
import { SystemBadge } from '@/entities/rom/ui/SystemBadge';
import { isRowDimmed, type RomRowState } from '@/entities/rom/model/shelf';
import { RomStateIcon } from '@/entities/rom/ui/RomStateIcon';

import { DETAILS_COLUMNS } from '../model/details-columns';

export type RomDetailsRowProps = {
  rom: Rom;
  state: RomRowState;
};

export function RomDetailsRow({ rom, state }: RomDetailsRowProps) {
  const dimmed = isRowDimmed(state);
  return (
    <div className={cn(DETAILS_COLUMNS, 'w-full', dimmed && 'opacity-50')}>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-medium">{rom.displayName}</span>
        <RomStateIcon state={state} />
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <SystemBadge code={rom.system} />
        <span className="text-muted-foreground truncate text-xs">
          {getSystemDisplayName(rom.system)}
        </span>
      </span>
      <span className="text-muted-foreground truncate text-xs">{rom.region}</span>
      <span className="text-muted-foreground text-right text-xs tabular-nums">
        {rom.size ? formatBytes(rom.size) : ''}
      </span>
      <span className="text-muted-foreground text-xs tabular-nums">
        {rom.createdAt.toLocaleDateString()}
      </span>
    </div>
  );
}
