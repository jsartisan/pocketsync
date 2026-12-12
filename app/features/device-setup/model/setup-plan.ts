import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';
import type { EmulatorStatus, EmulatorsOverview } from '@/types/emulator';
import { SYSTEM_SORT_ORDER } from '@/shared/lib/order-systems';

/** Which of a system's games the wizard copies onto this device. */
export type GamesChoice = 'all' | 'favorites' | 'later';

/** One system the master library holds, and what plays it on this device. */
export type SetupSystem = {
  system: SystemCode;
  games: Rom[];
  bytes: number;
  favoriteBytes: number;
  /** `null` when nothing Pocketsync installs plays this system here yet. */
  emulator: EmulatorStatus | null;
};

const sortIndex = (system: SystemCode) => {
  const index = SYSTEM_SORT_ORDER.indexOf(system);
  return index === -1 ? SYSTEM_SORT_ORDER.length : index;
};

/** The library's systems in the usual order, each with its games and the emulator that plays it. */
export function setupSystems(roms: Rom[], overview: EmulatorsOverview): SetupSystem[] {
  const bySystem = new Map<SystemCode, SetupSystem>();
  for (const rom of roms) {
    let entry = bySystem.get(rom.system);
    if (!entry) {
      const emulator = overview.emulators.find(
        (candidate) => candidate.state !== 'unavailable' && candidate.systems.includes(rom.system)
      );
      entry = {
        system: rom.system,
        games: [],
        bytes: 0,
        favoriteBytes: 0,
        emulator: emulator ?? null,
      };
      bySystem.set(rom.system, entry);
    }
    entry.games.push(rom);
    entry.bytes += rom.size;
    if (rom.favorite) entry.favoriteBytes += rom.size;
  }
  return [...bySystem.values()].sort((a, b) => sortIndex(a.system) - sortIndex(b.system));
}

export const canSetUp = (system: SetupSystem) => system.emulator !== null;

/** The systems picked before the user changes anything: every one this device can play. */
export const defaultPicks = (systems: SetupSystem[]) =>
  systems.filter(canSetUp).map((system) => system.system);

/** The system's games the choice copies, leaving out the ones already on this device. */
export function gamesToInstall(
  system: SetupSystem,
  choice: GamesChoice,
  installedIds: ReadonlySet<string>
): Rom[] {
  if (choice === 'later') return [];
  const games: Rom[] = [];
  for (const rom of system.games) {
    if (installedIds.has(rom.id)) continue;
    if (choice === 'favorites' && !rom.favorite) continue;
    games.push(rom);
  }
  return games;
}

/** Bytes the choice copies across the picked systems. */
export function bytesToCopy(systems: SetupSystem[], choice: GamesChoice) {
  let total = 0;
  for (const system of systems) {
    if (choice === 'all') total += system.bytes;
    if (choice === 'favorites') total += system.favoriteBytes;
  }
  return total;
}
