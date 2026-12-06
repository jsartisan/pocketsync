import type { SavesReport } from '@/types/saves';
import { pluralize } from '@/utils/string.utils';

const saves = (count: number) => `${count} ${pluralize(count, 'save')}`;

/** One line on what a save sync will copy, before it runs. */
export function describePendingSaves(report: SavesReport): string {
  const { toLibrary, toDevice, conflicts } = report;
  if (toLibrary + toDevice + conflicts.length === 0) return 'Saves are in sync';
  const parts: string[] = [];
  if (toLibrary > 0) parts.push(`${saves(toLibrary)} to bring into the library`);
  if (toDevice > 0) parts.push(`${saves(toDevice)} to copy to the device`);
  if (conflicts.length > 0) {
    parts.push(`${conflicts.length} changed on both sides`);
  }
  return parts.join(', ');
}

/** One line on what a save sync did. */
export function describeSyncedSaves(report: SavesReport): string {
  const { toLibrary, toDevice, conflicts, failed } = report;
  const parts: string[] = [];
  if (toLibrary > 0) parts.push(`Brought ${saves(toLibrary)} into the library`);
  if (toDevice > 0) parts.push(`copied ${saves(toDevice)} to the device`);
  if (parts.length === 0) parts.push('Saves were already in sync');
  if (conflicts.length > 0)
    parts.push(
      `${conflicts.length} ${pluralize(conflicts.length, 'needs', 'need')} you to pick a copy`
    );
  if (failed.length > 0) parts.push(`${failed.length} failed`);
  const line = parts.join(', ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}

export type SaveKey = { name: string; kind: 'save' | 'state'; system: string; emulator: string };

/** Splits `saves/retroarch/gba/Emerald.srm` into what the user recognises. */
export function parseSaveKey(key: string): SaveKey {
  const [kind = '', emulator = '', system = '', ...rest] = key.split('/');
  return {
    name: rest.join('/'),
    kind: kind === 'states' ? 'state' : 'save',
    system,
    emulator,
  };
}
