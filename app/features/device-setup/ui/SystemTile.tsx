import { Icon } from 'ui/components/Icon';
import { IconCheck } from '@tabler/icons-react';
import { ToggleButton } from 'ui/components/ToggleButton';
import { cn } from 'ui/lib/utils';

import { getSystemDisplayName } from '@/utils/systems';

import { SystemArt } from './SystemArt';
import { canSetUp, type SetupSystem } from '../model/setup-plan';

export type SystemTileProps = {
  system: SetupSystem;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
};

/** One system as a large card that toggles whether setup includes it. */
export function SystemTile({ system, isSelected, onChange }: SystemTileProps) {
  const playable = canSetUp(system);
  const games = `${system.games.length} ${system.games.length === 1 ? 'game' : 'games'}`;
  const detail = playable
    ? `${games} · ${system.emulator?.name}`
    : `${games} · can't play here yet`;
  return (
    <ToggleButton
      isSelected={isSelected}
      onChange={onChange}
      isDisabled={!playable}
      className={cn(
        'bg-card relative h-auto min-h-36 flex-col items-stretch gap-1 rounded-xl border-2 p-3 text-left whitespace-normal shadow-xs',
        'hover:bg-accent selected:bg-card selected:border-foreground border-border selected:shadow-xs'
      )}
    >
      <span
        className={cn(
          'absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full border-2',
          isSelected ? 'bg-foreground border-foreground text-background' : 'border-border'
        )}
      >
        {isSelected ? <Icon icon={IconCheck} size="xs" /> : null}
      </span>
      <SystemArt system={system.system} className="my-1 h-24 w-full" />
      <span className="text-sm font-semibold">{getSystemDisplayName(system.system)}</span>
      <span className="text-muted-foreground truncate text-xs">{detail}</span>
    </ToggleButton>
  );
}
