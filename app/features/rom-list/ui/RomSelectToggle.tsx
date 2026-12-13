import { Icon } from 'ui/components/Icon';
import { ToggleButton } from 'ui/components/ToggleButton';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';
import { IconSquareCheck, IconSquareCheckFilled } from '@tabler/icons-react';

export type RomSelectToggleProps = {
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
};

/** Turns select mode on, where a click or tap picks a game instead of opening it. */
export function RomSelectToggle({ isSelected, onChange }: RomSelectToggleProps) {
  return (
    <TooltipTrigger delay={500}>
      <ToggleButton
        aria-label="Select games"
        size="icon-sm"
        isSelected={isSelected}
        onChange={onChange}
      >
        <Icon icon={isSelected ? IconSquareCheckFilled : IconSquareCheck} size="sm" />
      </ToggleButton>
      <Tooltip>Select games</Tooltip>
    </TooltipTrigger>
  );
}
