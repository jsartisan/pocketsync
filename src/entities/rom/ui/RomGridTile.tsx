import { cn } from 'ui/lib/utils';
import { Icon } from 'ui/components/Icon';
import { MediaImage } from 'ui/components/MediaImage';
import { IconDeviceGamepad2 } from '@tabler/icons-react';

import type { Rom } from '@/types/rom';
import { getSystemColor } from '@/utils/system.utils';

import { SystemBadge } from './SystemBadge';
import { RomMissingIcon } from './RomMissingIcon';
import { isRomAvailable } from '../lib/availability';
import { useRomCoverUrl } from '../hooks/useRomCoversQuery';

export type RomGridTileProps = {
  rom: Rom;
};

/** A cover-shaped tile. Games without a downloaded cover get a placeholder tinted with the system colour. */
export function RomGridTile({ rom }: RomGridTileProps) {
  const available = isRomAvailable(rom);
  const coverUrl = useRomCoverUrl(rom.id);
  const tint = {
    backgroundImage: `linear-gradient(160deg, ${getSystemColor(rom.system)}, transparent 80%)`,
  };
  return (
    <div className={cn('flex w-full min-w-0 flex-col gap-1.5', !available && 'opacity-50')}>
      <div className="bg-muted relative aspect-[3/4] overflow-hidden rounded-md shadow-xs">
        {coverUrl ? (
          <MediaImage
            src={coverUrl}
            alt=""
            loading="lazy"
            aspectRatio="3/4"
            className="absolute inset-0 size-full rounded-md object-contain"
          />
        ) : (
          <>
            <div aria-hidden className="absolute inset-0 opacity-30" style={tint} />
            <div className="text-muted-foreground/40 absolute inset-0 grid place-items-center">
              <Icon icon={IconDeviceGamepad2} size="xl" />
            </div>
          </>
        )}
        <SystemBadge code={rom.system} className="absolute top-1.5 left-1.5" />
      </div>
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
