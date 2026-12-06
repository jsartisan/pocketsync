import { describe, expect, it } from 'vitest';

import type { ImportFailure } from '@/types/electron-api';

import { summarizeImport } from './import-summary';

const root = '/storage/6864-D0A8/Emulation';

function result(failed: ImportFailure[], totalProcessed = 0) {
  return { canceled: false, imported: [], failed, totalProcessed };
}

describe('summarizeImport', () => {
  it('reports nothing for a canceled picker', () => {
    expect(summarizeImport({ ...result([]), canceled: true })).toBeNull();
  });

  it('groups failures by kind and says a shared reason once', () => {
    const notFound = 'Not found. Check the drive is plugged into the phone.';
    const summary = summarizeImport(
      result(
        [
          { file: `${root}/roms/gba/a.gba`, reason: notFound, kind: 'unreadable' },
          { file: `${root}/roms/gba/b.gba`, reason: notFound, kind: 'unreadable' },
          {
            file: `${root}/roms/nes/two.zip`,
            reason: 'Found multiple ROM files in zip file.',
            kind: 'archive',
          },
          {
            file: `${root}/roms/nes/Mario.nes`,
            reason: 'ROM "Mario.nes" already exists (duplicate of "Mario.nes")',
            kind: 'duplicate',
          },
        ],
        84
      )
    );

    expect(summary?.added).toBe(84);
    expect(summary?.problemCount).toBe(3);
    expect(summary?.duplicates.map((file) => file.name)).toEqual(['Mario.nes']);
    expect(summary?.problems.map((group) => [group.title, group.sharedReason])).toEqual([
      ["2 files couldn't be read", notFound],
      ["1 archive couldn't be imported", 'Found multiple ROM files in zip file.'],
    ]);
  });

  it('shows each file relative to the folder they all share', () => {
    const summary = summarizeImport(
      result([
        { file: `${root}/roms/gba/a.gba`, reason: 'x', kind: 'other' },
        { file: `${root}/roms/psx/disc/b.bin`, reason: 'y', kind: 'other' },
      ])
    );

    const files = summary?.problems[0].files ?? [];
    expect(files.map((file) => [file.folder, file.name])).toEqual([
      ['gba', 'a.gba'],
      ['psx/disc', 'b.bin'],
    ]);
    expect(summary?.problems[0].sharedReason).toBeNull();
  });
});
