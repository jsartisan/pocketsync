import { describe, expect, it } from 'vitest';

import type { SavesReport } from '@/types/saves';

import { describePendingSaves, describeSyncedSaves, parseSaveKey } from './saves-summary';

const report = (overrides: Partial<SavesReport>): SavesReport => ({
  supported: true,
  toLibrary: 0,
  toDevice: 0,
  conflicts: [],
  failed: [],
  ...overrides,
});

const conflict = { key: 'saves/retroarch/gba/Emerald.srm' };

describe('describePendingSaves', () => {
  it('says when nothing would move', () => {
    expect(describePendingSaves(report({}))).toBe('Saves are in sync');
  });

  it('counts each direction and the conflicts', () => {
    expect(describePendingSaves(report({ toLibrary: 2, toDevice: 1, conflicts: [conflict] }))).toBe(
      '2 saves to bring into the library, 1 save to copy to the device, 1 changed on both sides'
    );
  });
});

describe('describeSyncedSaves', () => {
  it('reports copies, conflicts and failures', () => {
    expect(
      describeSyncedSaves(
        report({ toLibrary: 1, conflicts: [conflict], failed: [{ key: 'x', message: 'no' }] })
      )
    ).toBe('Brought 1 save into the library, 1 needs you to pick a copy, 1 failed');
  });

  it('says when there was nothing to copy', () => {
    expect(describeSyncedSaves(report({}))).toBe('Saves were already in sync');
  });
});

describe('parseSaveKey', () => {
  it('names the file, system and kind', () => {
    expect(parseSaveKey('states/retroarch/snes/sub/Mario.state1')).toEqual({
      name: 'sub/Mario.state1',
      kind: 'state',
      system: 'snes',
      emulator: 'retroarch',
    });
  });
});
