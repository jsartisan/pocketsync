import { cn } from 'ui/lib/utils';

import type { Rom } from '@/types/rom';

import { RomCover } from './RomCover';
import { SystemBadge } from './SystemBadge';
import { isRowDimmed, type RomRowState } from '../model/shelf';
import { RomStateIcon } from './RomStateIcon';

export type RomGridTileProps = {
  rom: Rom;
  state: RomRowState;
};

/** A cover-shaped tile with the game's name and region under it. */
export function RomGridTile({ rom, state }: RomGridTileProps) {
  const dimmed = isRowDimmed(state);
  return (
    <div className={cn('flex w-full min-w-0 flex-col gap-1.5', dimmed && 'opacity-50')}>
      <RomCover rom={rom}>
        <SystemBadge code={rom.system} className="absolute top-1.5 left-1.5" />
      </RomCover>
      <div className="flex min-w-0 flex-col gap-0.5 px-0.5">
        <span className="line-clamp-2 text-xs leading-snug font-medium">{rom.displayName}</span>
        <span className="text-muted-foreground flex items-center gap-1 text-[11px]">
          {rom.region}
          <RomStateIcon state={state} />
        </span>
      </div>
    </div>
  );
}
