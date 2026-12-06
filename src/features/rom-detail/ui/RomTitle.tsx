import { useState } from 'react';
import { IconHeart, IconHeartFilled } from '@tabler/icons-react';
import type { GameInfoAndUserProgress } from '@retroachievements/api';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';
import { MediaImage } from 'ui/components/MediaImage';

import type { Rom } from '@/types/rom';
import { raMediaUrl } from '@/features/rom-detail/lib/format';

export type RomTitleProps = {
  rom: Rom;
  metadata: GameInfoAndUserProgress | null | undefined;
  showIcon: boolean;
  loading: boolean;
  disabled: boolean;
  updating: boolean;
  onFavoriteChange: (favorite: boolean) => void;
};

/** The ROM name with its RetroAchievements icon and a favorite toggle. */
export function RomTitle({
  rom,
  metadata,
  showIcon,
  loading,
  disabled,
  updating,
  onFavoriteChange,
}: RomTitleProps) {
  const [failedIcon, setFailedIcon] = useState<string | null>(null);
  const iconUrl = metadata?.imageIcon ? raMediaUrl(metadata.imageIcon) : undefined;
  const iconMissing = !loading && !iconUrl;
  const iconFailed = failedIcon !== null && failedIcon === iconUrl;

  const handleIconError = () => setFailedIcon(iconUrl ?? null);
  const handleFavorite = () => onFavoriteChange(!rom.favorite);

  return (
    <div className="flex items-center gap-3">
      {showIcon && !iconMissing && !iconFailed ? (
        <MediaImage
          src={iconUrl}
          alt=""
          className="size-13 shrink-0 rounded-sm shadow-xs"
          onError={handleIconError}
        />
      ) : null}
      <span className="grow text-base leading-snug font-semibold">{rom.displayName}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Favorite"
        className="self-start"
        isDisabled={disabled}
        isPending={updating}
        onPress={handleFavorite}
      >
        <Icon icon={rom.favorite ? IconHeartFilled : IconHeart} size="sm" />
      </Button>
    </div>
  );
}
