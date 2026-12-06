import { describe, expect, it } from 'vitest';

import type { OrganizePlan } from '@/types/organize';

import { describePlan, groupUnits } from './organize-plan';

const plan: OrganizePlan = {
  id: '1',
  root: '/Volumes/SSD/Emulation',
  units: [
    {
      kind: 'bios',
      system: null,
      moves: [{ from: 'scph1001.bin', to: 'bios/scph1001.bin' }],
      renamed: false,
    },
    {
      kind: 'game',
      system: 'gb',
      moves: [
        { from: 'Tetris_(U).gb', to: 'roms/gb/Tetris (USA).gb' },
        { from: 'Tetris_(U).srm', to: 'saves/retroarch/gb/Tetris (USA).srm' },
      ],
      renamed: true,
    },
    {
      kind: 'game',
      system: 'gb',
      moves: [{ from: 'Red.gb', to: 'roms/gb/Red.gb' }],
      renamed: false,
    },
  ],
  inPlace: 2,
  left: [],
  unknown: [],
  unknownCount: 0,
};

describe('organize plan', () => {
  it('says what will move', () => {
    expect(describePlan(plan)).toBe(
      '2 games and 1 BIOS file will move (4 files, 1 renamed). 2 already in place.'
    );
    expect(describePlan({ ...plan, units: [], inPlace: 0 })).toBe('Nothing to move.');
  });

  it('groups BIOS files and each system', () => {
    expect(groupUnits(plan.units).map((group) => [group.label, group.units.length])).toEqual([
      ['BIOS', 1],
      ['Game Boy', 2],
    ]);
  });
});
