import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconPlus } from '@tabler/icons-react';

import { pluralize } from '@/utils/string.utils';
import { getSystemDisplayName } from '@/utils/systems';

import { SystemArt } from './SystemArt';
import { setUpOneSystem } from '../model/setup-store';
import type { SetupSystem } from '../model/setup-plan';

export type MoreSystemTileProps = {
  system: SetupSystem;
};

/** A library system this device can play but hasn't set up, with a button that sets it up. */
export function MoreSystemTile({ system }: MoreSystemTileProps) {
  const count = system.games.length;
  const handleSetUp = () => setUpOneSystem(system.system);
  return (
    <div className="bg-card shadow-card flex items-center gap-3 rounded-xl p-2 pr-3">
      <SystemArt system={system.system} className="h-12 w-16 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold">
          {getSystemDisplayName(system.system)}
        </span>
        <span className="text-muted-foreground truncate text-xs">
          {count} {pluralize(count, 'game')} · {system.emulator?.name}
        </span>
      </div>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`Set up ${getSystemDisplayName(system.system)}`}
        onPress={handleSetUp}
      >
        <Icon icon={IconPlus} size="sm" />
      </Button>
    </div>
  );
}
