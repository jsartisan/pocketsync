import { describe, expect, it } from 'vitest';

import type { Rom } from '@/types/rom';

import { driveRecheckInterval, romRowState, romsOnShelf, shelfIndex } from './shelf';

const rom = (id: string, overrides: Partial<Rom> = {}) =>
  ({ id, system: 'snes', tags: [], filePathExists: true, ...overrides }) as Rom;

const installed = new Set(['chrono']);
const chrono = rom('chrono', { volumeDisconnected: true, filePathExists: false });
const metroid = rom('metroid', { system: 'gba', tags: ['rpg'] });
const okami = rom('okami', { system: 'ps2', volumeDisconnected: true, filePathExists: false });
const gone = rom('gone', { filePathExists: false });

describe('romsOnShelf', () => {
  it('keeps only installed games in the library, whether or not the drive is plugged in', () => {
    expect(romsOnShelf([chrono, metroid, okami], 'device', installed)).toEqual([chrono]);
  });

  it('keeps every imported game in the master library', () => {
    expect(romsOnShelf([chrono, metroid, okami], 'library', installed)).toHaveLength(3);
  });
});

describe('romRowState', () => {
  it('never dims a game in the library, since it plays from its installed copy', () => {
    expect(romRowState(chrono, 'device', installed)).toBe('ready');
  });

  it('marks installed games in the master library even with the drive unplugged', () => {
    expect(romRowState(chrono, 'library', installed)).toBe('installed');
  });

  it('tells an unplugged drive apart from a file that is gone', () => {
    expect(romRowState(metroid, 'library', installed)).toBe('ready');
    expect(romRowState(okami, 'library', installed)).toBe('unplugged');
    expect(romRowState(gone, 'library', installed)).toBe('missing');
  });
});

describe('shelfIndex', () => {
  it('counts the systems and lists the tags of the games given', () => {
    expect(shelfIndex([chrono, metroid, gone])).toEqual({
      systemCounts: { snes: 2, gba: 1 },
      tags: ['rpg'],
    });
  });
});

describe('driveRecheckInterval', () => {
  it('keeps checking for the drive while any game is on an unplugged drive', () => {
    expect(driveRecheckInterval([metroid, okami])).toBeGreaterThan(0);
  });

  it('stops checking once every drive is plugged in, or a missing file is only missing', () => {
    expect(driveRecheckInterval([metroid, gone])).toBe(false);
    expect(driveRecheckInterval(undefined)).toBe(false);
  });
});
