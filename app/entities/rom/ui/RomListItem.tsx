import { cn } from 'ui/lib/utils';

import type { Rom } from '@/types/rom';

import { SystemBadge } from './SystemBadge';
import { isRowDimmed, type RomRowState } from '../model/shelf';
import { RomStateIcon } from './RomStateIcon';

export type RomListItemProps = {
  rom: Rom;
  state: RomRowState;
};

export function RomListItem({ rom, state }: RomListItemProps) {
  const dimmed = isRowDimmed(state);
  return (
    <div className={cn('flex items-center gap-2', dimmed && 'opacity-50')}>
      <SystemBadge code={rom.system} />
      <span className={cn('truncate font-medium', dimmed && 'text-muted-foreground')}>
        {rom.displayName}
      </span>
      <span className="text-muted-foreground text-xs whitespace-nowrap">{rom.region}</span>
      <RomStateIcon state={state} />
    </div>
  );
}
