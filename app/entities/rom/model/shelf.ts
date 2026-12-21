import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';

/**
 * The two lists of games. `library`: every game imported from the library drive. `device`: the
 * games installed on this device, which play with the library drive unplugged.
 */
export type Shelf = 'device' | 'library';

export const SHELVES: readonly Shelf[] = ['device', 'library'];

export const isShelf = (value: string): value is Shelf =>
  (SHELVES as readonly string[]).includes(value);

export function romsOnShelf(roms: Rom[], shelf: Shelf, installedIds: ReadonlySet<string>) {
  if (shelf === 'library') return roms;
  return roms.filter((rom) => installedIds.has(rom.id));
}

/** How a game shows in a list: dimmed when it can't be installed or played from here right now. */
export type RomRowState = 'ready' | 'installed' | 'unplugged' | 'missing';

export function romRowState(
  rom: Rom,
  shelf: Shelf,
  installedIds: ReadonlySet<string>
): RomRowState {
  if (shelf === 'device') return 'ready';
  if (installedIds.has(rom.id)) return 'installed';
  if (rom.filePathExists) return 'ready';
  return rom.volumeDisconnected ? 'unplugged' : 'missing';
}

/** The systems and tags of a list of games, with a count of games for each. */
export function shelfIndex(roms: Rom[]) {
  const systemCounts: Partial<Record<SystemCode, number>> = {};
  const tags = new Set<string>();
  for (const rom of roms) {
    systemCounts[rom.system] = (systemCounts[rom.system] ?? 0) + 1;
    for (const tag of rom.tags ?? []) tags.add(tag);
  }
  return { systemCounts, tags: [...tags].sort((a, b) => a.localeCompare(b)) };
}

export const isRowDimmed = (state: RomRowState) => state === 'unplugged' || state === 'missing';

/**
 * On a phone nothing tells the app when a drive is plugged in, so while games sit on an unplugged
 * drive the list is read again every few seconds, and they light up soon after the drive comes
 * back. Desktops hear it from Rust instead (`drive-changes.ts`).
 */
export const driveRecheckInterval = (roms: Rom[] | undefined) =>
  roms?.some((rom) => rom.volumeDisconnected) ? 3000 : false;
