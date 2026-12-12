import { cn } from 'ui/lib/utils';

import type { SystemCode } from '@/types/system';
import { getSystemColor } from '@/utils/system.utils';
import { getSystemAbbreviation } from '@/utils/systems';

const PHOTOS = import.meta.glob<string>('@/assets/systems/*.webp', {
  eager: true,
  import: 'default',
});

const photoOf = (system: SystemCode) =>
  Object.entries(PHOTOS).find(([path]) => path.endsWith(`/${system}.webp`))?.[1];

export type SystemArtProps = {
  system: SystemCode;
  className?: string;
};

/** A photo of the system's hardware, or its coloured badge when there is no photo. */
export function SystemArt({ system, className }: SystemArtProps) {
  const photo = photoOf(system);
  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        draggable={false}
        className={cn('object-contain drop-shadow-md select-none', className)}
      />
    );
  }
  return (
    <span className={cn('flex items-center justify-center', className)}>
      <span
        style={{ backgroundColor: getSystemColor(system) }}
        className="rounded-md px-2.5 py-1 text-sm font-bold tracking-wide text-white/90 shadow-xs"
      >
        {getSystemAbbreviation(system)}
      </span>
    </span>
  );
}
