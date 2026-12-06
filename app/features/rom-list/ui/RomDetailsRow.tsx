import { cn } from 'ui/lib/utils';

import type { Rom } from '@/types/rom';
import { formatBytes } from '@/utils/number.utils';
import { getSystemDisplayName } from '@/utils/systems';
import { SystemBadge } from '@/entities/rom/ui/SystemBadge';
import { RomMissingIcon } from '@/entities/rom/ui/RomMissingIcon';
import { isRomAvailable } from '@/entities/rom/lib/availability';

import { DETAILS_COLUMNS } from '../model/details-columns';

export type RomDetailsRowProps = {
  rom: Rom;
};

export function RomDetailsRow({ rom }: RomDetailsRowProps) {
  const available = isRomAvailable(rom);
  return (
    <div className={cn(DETAILS_COLUMNS, 'w-full', !available && 'opacity-50')}>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate font-medium">{rom.displayName}</span>
        {available ? null : <RomMissingIcon />}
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
