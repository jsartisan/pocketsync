import { Icon } from 'ui/components/Icon';
import { ToggleButton } from 'ui/components/ToggleButton';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';
import { IconHeart, IconHeartFilled } from '@tabler/icons-react';

export type RomFavoritesToggleProps = {
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
};

export function RomFavoritesToggle({ isSelected, onChange }: RomFavoritesToggleProps) {
  return (
    <TooltipTrigger delay={500}>
      <ToggleButton
        aria-label="Favorites only"
        size="icon-sm"
        isSelected={isSelected}
        onChange={onChange}
      >
        <Icon icon={isSelected ? IconHeartFilled : IconHeart} size="sm" />
      </ToggleButton>
      <Tooltip>Favorites only</Tooltip>
    </TooltipTrigger>
  );
}
