import type { ReactNode } from 'react';
import { cn } from 'ui/lib/utils';
import { Icon } from 'ui/components/Icon';
import { MediaImage } from 'ui/components/MediaImage';
import { IconDeviceGamepad2 } from '@tabler/icons-react';

import type { Rom } from '@/types/rom';
import { getSystemColor } from '@/utils/system.utils';

import { useRomCoverUrl } from '../hooks/useRomCoversQuery';

export type RomCoverProps = {
  rom: Rom;
  className?: string;
  /** Drawn over the placeholder when the ROM has no cover yet. */
  placeholder?: ReactNode;
  children?: ReactNode;
};

/** A 3:4 cover box. Games without a downloaded cover get a placeholder tinted with the system colour. */
export function RomCover({ rom, className, placeholder, children }: RomCoverProps) {
  const coverUrl = useRomCoverUrl(rom.id);
  const tint = {
    backgroundImage: `linear-gradient(160deg, ${getSystemColor(rom.system)}, transparent 80%)`,
  };
  return (
    <div
      className={cn(
        'bg-muted relative aspect-[3/4] overflow-hidden rounded-md shadow-xs',
        className
      )}
    >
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
            {placeholder ?? <Icon icon={IconDeviceGamepad2} size="xl" />}
          </div>
        </>
      )}
      {children}
    </div>
  );
}
