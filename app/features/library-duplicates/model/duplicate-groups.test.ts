import { describe, expect, it } from 'vitest';

import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';

import { type DuplicatePreference, findDuplicateGroups } from './duplicate-groups';

const regionOf = (filename: string): Rom['region'] => {
  if (/\((USA|U)[,)]/.test(filename)) return 'USA';
  if (/\(World\)/.test(filename)) return 'World';
  if (/\(Europe|\(Germany/.test(filename)) return 'Europe';
  if (/\((Japan|J)\)/.test(filename)) return 'Japan';
  return 'Unknown';
};

const rom = (filename: string, system: SystemCode = 'snes'): Rom => ({
  id: filename,
  system,
  displayName: filename,
  region: regionOf(filename),
  filePath: `/lib/roms/${system}/${filename}`,
  filename,
  romFilename: filename,
  size: 1,
  md5: filename,
  fileCrc32: '0',
  ramd5: null,
  verified: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

const usa: DuplicatePreference = { region: 'USA', language: 'En' };

const kept = (roms: Rom[], preference = usa, overrides = {}) =>
  findDuplicateGroups(roms, preference, overrides).map((group) => ({
    keep: group.keep.filename,
    extras: group.extras.map((extra) => extra.filename),
  }));

describe('findDuplicateGroups', () => {
  it('keeps the preferred region and flags the other copies', () => {
    const roms = [
      rom('Chrono Trigger (Japan).sfc'),
      rom('Chrono Trigger (USA).sfc'),
      rom('Super Metroid (Japan, USA) (En,Ja).sfc'),
      rom('Earthbound (USA).sfc'),
    ];
    expect(kept(roms)).toEqual([
      { keep: 'Chrono Trigger (USA).sfc', extras: ['Chrono Trigger (Japan).sfc'] },
    ]);
    expect(kept(roms, { region: 'Japan', language: 'any' })).toEqual([
      { keep: 'Chrono Trigger (Japan).sfc', extras: ['Chrono Trigger (USA).sfc'] },
    ]);
  });

  it('prefers a copy in the chosen language before the region', () => {
    const roms = [
      rom('Asterix (Europe) (En,Fr,De).sfc'),
      rom('Asterix (Germany).sfc'),
      rom('Asterix (USA).sfc'),
    ];
    expect(kept(roms, { region: 'Europe', language: 'Fr' })[0].keep).toBe(
      'Asterix (Europe) (En,Fr,De).sfc'
    );
    expect(kept(roms, { region: 'Japan', language: 'En' })[0].keep).toBe('Asterix (USA).sfc');
  });

  it('keeps an English translation over the original for an English speaker', () => {
    const roms = [
      rom('Mother 3 (Japan).gba', 'gba'),
      rom('Mother 3 (Japan) [T+Eng1.3].gba', 'gba'),
    ];
    expect(kept(roms)[0].keep).toBe('Mother 3 (Japan) [T+Eng1.3].gba');
  });

  it('keeps the latest revision and a clean dump over betas and bad dumps', () => {
    expect(
      kept([
        rom('Zelda (USA).sfc'),
        rom('Zelda (USA) (Rev 1).sfc'),
        rom('Zelda (USA) (Beta).sfc'),
        rom('Zelda (USA) (Rev 2) [b1].sfc'),
      ])[0]
    ).toEqual({
      keep: 'Zelda (USA) (Rev 1).sfc',
      extras: ['Zelda (USA).sfc', 'Zelda (USA) (Beta).sfc', 'Zelda (USA) (Rev 2) [b1].sfc'],
    });
  });

  it('matches titles written with a moved article or different punctuation', () => {
    const groups = kept([
      rom('Legend of Zelda, The - A Link to the Past (Europe).sfc'),
      rom('The Legend of Zelda: A Link to the Past (USA).sfc'),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].keep).toBe('The Legend of Zelda: A Link to the Past (USA).sfc');
  });

  it('never groups discs of one game, games on different systems, or arcade sets', () => {
    expect(
      kept([
        rom('Final Fantasy VII (USA) (Disc 1).chd', 'psx'),
        rom('Final Fantasy VII (USA) (Disc 2).chd', 'psx'),
        rom('Tetris (World).gb', 'gb'),
        rom('Tetris (World).nes', 'nes'),
        rom('sf2.zip', 'arcade'),
        rom('sf2ce.zip', 'arcade'),
      ])
    ).toEqual([]);
  });

  it('groups the matching disc of each region together', () => {
    expect(
      kept([
        rom('Final Fantasy VII (USA) (Disc 1).chd', 'psx'),
        rom('Final Fantasy VII (Europe) (Disc 1).chd', 'psx'),
      ])
    ).toEqual([
      {
        keep: 'Final Fantasy VII (USA) (Disc 1).chd',
        extras: ['Final Fantasy VII (Europe) (Disc 1).chd'],
      },
    ]);
  });

  it('keeps the copy the user picked instead', () => {
    const roms = [rom('Chrono Trigger (Japan).sfc'), rom('Chrono Trigger (USA).sfc')];
    const [group] = findDuplicateGroups(roms, usa);
    expect(kept(roms, usa, { [group.key]: 'Chrono Trigger (Japan).sfc' })).toEqual([
      { keep: 'Chrono Trigger (Japan).sfc', extras: ['Chrono Trigger (USA).sfc'] },
    ]);
  });
});
