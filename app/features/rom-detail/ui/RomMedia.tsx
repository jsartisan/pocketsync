import type { GameInfoAndUserProgress } from '@retroachievements/api';
import { MediaImage } from 'ui/components/MediaImage';

import type { Rom } from '@/types/rom';
import { raScreenshots } from '@/features/rom-detail/lib/ra-screenshots';

import { RomDetailCover } from './RomDetailCover';

export type RomMediaProps = {
  rom: Rom;
  metadata: GameInfoAndUserProgress | null | undefined;
};

/** The library's cover for the game, then any screenshots RetroAchievements has. */
export function RomMedia({ rom, metadata }: RomMediaProps) {
  const screenshots = raScreenshots(metadata);
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      <figure className="flex flex-col gap-2">
        <RomDetailCover rom={rom} className="max-w-none" />
        <figcaption className="text-muted-foreground text-xs">Cover</figcaption>
      </figure>
      {screenshots.map((shot) => (
        <figure key={shot.label} className="flex flex-col gap-2">
          <MediaImage
            src={shot.url}
            alt={shot.label}
            loading="lazy"
            aspectRatio="4/3"
            className="w-full rounded-md object-cover shadow-xs"
          />
          <figcaption className="text-muted-foreground text-xs">{shot.label}</figcaption>
        </figure>
      ))}
    </div>
  );
}
