import type { CSSProperties } from 'react';
import { Focusable } from 'react-aria-components';
import {
  IconCircleCheck,
  IconHeart,
  IconHeartFilled,
  IconRosetteDiscountCheck,
} from '@tabler/icons-react';
import { Icon } from 'ui/components/Icon';
import { Link } from 'ui/components/Link';
import { Badge } from 'ui/components/Badge';
import { Button } from 'ui/components/Button';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';

import type { Rom } from '@/types/rom';
import { getSystemDisplayName } from '@/utils/systems';
import { getSystemColor } from '@/utils/system.utils';
import { useRomCoverUrl } from '@/entities/rom/hooks/useRomCoversQuery';
import { useCurrentShelf } from '@/entities/rom/hooks/useCurrentShelf';
import { useUpdateRomMutation } from '@/entities/rom/hooks/useRomMutations';
import { RomDetailCover } from '@/features/rom-detail/ui/RomDetailCover';
import { RomPlayActions } from '@/features/rom-detail/ui/RomPlayActions';

export type GameHeroProps = {
  rom: Rom;
  installed: boolean;
  releaseYear?: string;
  disabled: boolean;
};

/** Cover, name, system and the game's main actions, over a blurred wash of its cover art. */
export function GameHero({ rom, installed, releaseYear, disabled }: GameHeroProps) {
  const coverUrl = useRomCoverUrl(rom.id);
  const updateRom = useUpdateRomMutation();
  const shelf = useCurrentShelf();
  const backdrop: CSSProperties = coverUrl
    ? { backgroundImage: `url("${coverUrl}")` }
    : {
        backgroundImage: `linear-gradient(160deg, ${getSystemColor(rom.system)}, transparent 70%)`,
      };

  const handleFavorite = () =>
    updateRom.mutate({ id: rom.id, update: { favorite: !rom.favorite } });

  return (
    <section className="relative isolate -mt-14 pt-14 md:-mt-12 md:pt-12">
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
        <div
          className="absolute inset-0 scale-125 bg-cover bg-center opacity-35 blur-2xl"
          style={backdrop}
        />
        <div className="to-background absolute inset-0 bg-linear-to-b from-transparent from-30%" />
      </div>
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-5 px-5 pt-2 pb-6 md:flex-row md:items-end md:gap-8 md:pt-4">
        <RomDetailCover rom={rom} className="w-40 max-w-none shrink-0 shadow-xl md:mx-0 md:w-52" />
        <div className="flex w-full min-w-0 flex-1 flex-col items-center gap-3 text-center md:w-auto md:items-start md:text-left">
          <h1 className="text-2xl leading-tight font-bold text-balance md:text-4xl">
            {rom.displayName}
          </h1>
          <p className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm">
            <Link
              to="/$shelf/systems/$system"
              params={{ shelf, system: rom.system }}
              variant="vanilla"
            >
              {getSystemDisplayName(rom.system)}
            </Link>
            {rom.region !== 'Unknown' ? <span aria-hidden>·</span> : null}
            {rom.region !== 'Unknown' ? <span>{rom.region}</span> : null}
            {releaseYear ? <span aria-hidden>·</span> : null}
            {releaseYear ? <span>{releaseYear}</span> : null}
          </p>
          {installed || rom.verified ? (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {installed ? (
                <Badge variant="secondary">
                  <Icon icon={IconCircleCheck} size="xxs" />
                  Installed
                </Badge>
              ) : null}
              {rom.verified ? (
                <TooltipTrigger>
                  <Focusable>
                    <span className="rounded-full" tabIndex={0}>
                      <Badge variant="secondary">
                        <Icon icon={IconRosetteDiscountCheck} size="xxs" />
                        Verified
                      </Badge>
                    </span>
                  </Focusable>
                  <Tooltip>Verified ROM with RetroAchievements support</Tooltip>
                </TooltipTrigger>
              ) : null}
            </div>
          ) : null}
          <div className="flex w-full max-w-sm items-center gap-2 pt-1">
            <div className="min-w-0 flex-1">
              <RomPlayActions rom={rom} installed={installed} disabled={disabled} />
            </div>
            <Button
              variant="outline"
              size="icon"
              aria-label={rom.favorite ? 'Remove from favorites' : 'Add to favorites'}
              isDisabled={disabled}
              onPress={handleFavorite}
            >
              <Icon icon={rom.favorite ? IconHeartFilled : IconHeart} size="sm" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
