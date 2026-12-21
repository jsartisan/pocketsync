import { describe, expect, it } from 'vitest';

import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';
import type { EmulatorStatus } from '@/types/emulator';

import { deviceSystems } from './device-systems';
import type { SetupSystem } from './setup-plan';

const rom = (id: string, system: SystemCode, size: number) => ({ id, system, size }) as Rom;

const system = (
  code: SystemCode,
  games: Rom[],
  state: EmulatorStatus['state'] | null
): SetupSystem => ({
  system: code,
  games,
  bytes: 0,
  favoriteBytes: 0,
  emulator:
    state === null
      ? null
      : {
          id: 'retroarch',
          name: 'RetroArch',
          systems: [code],
          state,
          installedVersion: null,
          latestVersion: null,
          note: null,
        },
});

describe('deviceSystems', () => {
  const ps2 = system('ps2', [rom('gow', 'ps2', 4), rom('okami', 'ps2', 5)], 'update-available');
  const snes = system('snes', [rom('zelda', 'snes', 1)], 'installed');
  const gc = system('gc', [rom('melee', 'gc', 2)], 'missing');
  const wiiu = system('wiiu', [rom('mk8', 'wiiu', 9)], null);

  it('counts a system as ready once its emulator is installed and a game of it is here', () => {
    const { ready, more } = deviceSystems([ps2, snes, gc, wiiu], new Set(['gow']));
    expect(ready.map((entry) => [entry.system, entry.gamesHere.length, entry.bytesHere])).toEqual([
      ['ps2', 1, 4],
    ]);
    expect(more.map((entry) => entry.system)).toEqual(['snes', 'gc']);
  });

  it('offers every playable system on a device with nothing set up', () => {
    const { ready, more } = deviceSystems([ps2, snes, gc, wiiu], new Set());
    expect(ready).toEqual([]);
    expect(more.map((entry) => entry.system)).toEqual(['ps2', 'snes', 'gc']);
  });
});
