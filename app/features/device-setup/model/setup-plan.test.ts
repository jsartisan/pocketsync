import { describe, expect, it } from 'vitest';

import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';
import type { EmulatorStatus, EmulatorsOverview } from '@/types/emulator';

import { bytesToCopy, defaultPicks, gamesToInstall, setupSystems } from './setup-plan';

const rom = (id: string, system: SystemCode, size: number, favorite = false) =>
  ({ id, system, size, favorite }) as Rom;

const emulator = (
  id: EmulatorStatus['id'],
  systems: SystemCode[],
  state: EmulatorStatus['state'] = 'missing'
): EmulatorStatus => ({
  id,
  name: id,
  systems,
  state,
  installedVersion: null,
  latestVersion: null,
  note: null,
});

const overview: EmulatorsOverview = {
  emulators: [emulator('retroarch', ['gba', 'snes']), emulator('eden', ['switch'], 'unavailable')],
  systemsWithoutEmulator: ['wiiu'],
};

const roms = [
  rom('switch-1', 'switch', 9000),
  rom('gba-1', 'gba', 10, true),
  rom('snes-1', 'snes', 4),
  rom('gba-2', 'gba', 20),
  rom('wiiu-1', 'wiiu', 500),
];

describe('setupSystems', () => {
  it('lists the library systems in the usual order with what plays each one here', () => {
    const systems = setupSystems(roms, overview);
    expect(systems.map((system) => [system.system, system.emulator?.id ?? null])).toEqual([
      ['snes', 'retroarch'],
      ['gba', 'retroarch'],
      ['wiiu', null],
      ['switch', null],
    ]);
    expect(systems[1]).toMatchObject({ bytes: 30, favoriteBytes: 10 });
  });

  it('picks only the systems this device can play', () => {
    expect(defaultPicks(setupSystems(roms, overview))).toEqual(['snes', 'gba']);
  });
});

describe('gamesToInstall', () => {
  const gba = setupSystems(roms, overview)[1];

  it('skips games already on the device', () => {
    expect(gamesToInstall(gba, 'all', new Set(['gba-1'])).map((game) => game.id)).toEqual([
      'gba-2',
    ]);
  });

  it('copies only favorites, or nothing when games come later', () => {
    expect(gamesToInstall(gba, 'favorites', new Set()).map((game) => game.id)).toEqual(['gba-1']);
    expect(gamesToInstall(gba, 'later', new Set())).toEqual([]);
  });

  it('adds up what each choice copies', () => {
    const picked = setupSystems(roms, overview).slice(0, 2);
    expect(bytesToCopy(picked, 'all')).toBe(34);
    expect(bytesToCopy(picked, 'favorites')).toBe(10);
    expect(bytesToCopy(picked, 'later')).toBe(0);
  });
});
