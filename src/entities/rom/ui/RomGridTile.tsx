import { cn } from 'ui/lib/utils';

import type { Rom } from '@/types/rom';

import { RomCover } from './RomCover';
import { SystemBadge } from './SystemBadge';
import { RomMissingIcon } from './RomMissingIcon';
import { isRomAvailable } from '../lib/availability';

export type RomGridTileProps = {
  rom: Rom;
};

/** A cover-shaped tile with the game's name and region under it. */
export function RomGridTile({ rom }: RomGridTileProps) {
  const available = isRomAvailable(rom);
  return (
    <div className={cn('flex w-full min-w-0 flex-col gap-1.5', !available && 'opacity-50')}>
      <RomCover rom={rom}>
        <SystemBadge code={rom.system} className="absolute top-1.5 left-1.5" />
      </RomCover>
      <div className="flex min-w-0 flex-col gap-0.5 px-0.5">
        <span className="line-clamp-2 text-xs leading-snug font-medium">{rom.displayName}</span>
        <span className="text-muted-foreground flex items-center gap-1 text-[11px]">
          {rom.region}
          {available ? null : <RomMissingIcon />}
        </span>
      </div>
    </div>
  );
}
