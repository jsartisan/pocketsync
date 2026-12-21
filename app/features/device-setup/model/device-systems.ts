import type { Rom } from '@/types/rom';

import { canSetUp, type SetupSystem } from './setup-plan';

/** A system set up on this device: its emulator is installed and some of its games are here. */
export type ReadySystem = SetupSystem & {
  gamesHere: Rom[];
  bytesHere: number;
};

/**
 * The library's systems as This Device shows them. `ready`: playable here now. `more`: systems this
 * device can play once Pokketsync sets them up. Systems no emulator plays here are left out.
 */
export function deviceSystems(systems: SetupSystem[], installedIds: ReadonlySet<string>) {
  const ready: ReadySystem[] = [];
  const more: SetupSystem[] = [];
  for (const system of systems) {
    if (!canSetUp(system)) continue;
    const gamesHere = system.games.filter((rom) => installedIds.has(rom.id));
    const installed =
      system.emulator?.state === 'installed' || system.emulator?.state === 'update-available';
    if (!installed || gamesHere.length === 0) {
      more.push(system);
      continue;
    }
    let bytesHere = 0;
    for (const rom of gamesHere) bytesHere += rom.size;
    ready.push({ ...system, gamesHere, bytesHere });
  }
  return { ready, more };
}
