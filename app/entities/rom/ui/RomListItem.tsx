import { cn } from 'ui/lib/utils';

import type { Rom } from '@/types/rom';

import { SystemBadge } from './SystemBadge';
import { RomMissingIcon } from './RomMissingIcon';
import { isRomAvailable } from '../lib/availability';

export type RomListItemProps = {
  rom: Rom;
};

export function RomListItem({ rom }: RomListItemProps) {
  const available = isRomAvailable(rom);
  return (
    <div className={cn('flex items-center gap-2', !available && 'opacity-50')}>
      <SystemBadge code={rom.system} />
      <span className={cn('truncate font-medium', !available && 'text-muted-foreground')}>
        {rom.displayName}
      </span>
      <span className="text-muted-foreground text-xs whitespace-nowrap">{rom.region}</span>
      {available ? null : <RomMissingIcon />}
    </div>
  );
}
