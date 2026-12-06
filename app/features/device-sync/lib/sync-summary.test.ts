import { describe, expect, it } from 'vitest';

import { SyncError } from '@/errors';
import type { Rom } from '@/types/rom';
import type { SyncSkipReason, SyncStatus } from '@/types/electron-api';

import { summarizeSync } from './sync-summary';

const rom = { id: 'r' } as Rom;
const skip = (reason: SyncSkipReason['reason']): SyncSkipReason => ({ rom, reason, details: '' });

function status(totalFiles: number, filesSkipped: SyncSkipReason[] = [], failed = 0): SyncStatus {
  return {
    phase: 'done',
    totalFiles,
    filesProcessed: totalFiles,
    progressPercent: 100,
    filesSkipped,
    filesFailed: Array.from({ length: failed }, () => ({ rom, error: new SyncError('x') })),
  };
}

const texts = (s: SyncStatus) => summarizeSync(s).map(({ text }) => text);

describe('summarizeSync', () => {
  it('reports an empty selection', () => {
    expect(texts(status(0))).toEqual(['No files found matching your criteria']);
  });

  it('reports a clean copy', () => {
    expect(texts(status(3))).toEqual(['Copied 3 files', 'All files copied successfully']);
  });

  it('reports every file already on the card', () => {
    expect(texts(status(2, [skip('file_exists'), skip('file_exists')]))).toEqual([
      'Skipped all 2 files (already exist)',
      'No new files to copy',
    ]);
  });

  it('asks to reconnect when the drive dropped mid-sync', () => {
    expect(texts(status(3, [skip('volume_unreachable')]))).toEqual([
      'Copied 2 files',
      'Skipped 1 (drive not connected)',
      'Reconnect the drive and sync again to copy the rest',
    ]);
  });

  it('lists failures without a success line', () => {
    expect(texts(status(4, [skip('unsupported_format')], 1))).toEqual([
      'Copied 2 files',
      'Skipped 1 (unsupported extension)',
      '1 failed to copy',
    ]);
  });

  it('reports a total failure', () => {
    expect(texts(status(2, [], 2))).toEqual(['All 2 files failed to copy', 'No files were copied']);
  });
});

describe('summarizeSync with saves', () => {
  it('adds a line for the saves the sync moved', () => {
    const synced: SyncStatus = {
      ...status(0),
      saves: { supported: true, toLibrary: 2, toDevice: 0, conflicts: [], failed: [] },
    };
    expect(texts(synced)).toEqual([
      'No files found matching your criteria',
      'Brought 2 saves into the library',
    ]);
  });

  it('reports what ES-DE got after the files', () => {
    const esde = { ...status(1), esde: { mediaCopied: 3, gamelistsWritten: 1 } };
    expect(texts(esde)).toEqual([
      'Copied 1 files',
      'All files copied successfully',
      'Copied 3 images to ES-DE, updated 1 ES-DE gamelist',
    ]);
    const unchanged = { ...status(1), esde: { mediaCopied: 0, gamelistsWritten: 0, error: 'x' } };
    expect(texts(unchanged).slice(2)).toEqual(['ES-DE media was already up to date', 'x']);
  });

  it('reports BIOS files copied, and says nothing when the device had them', () => {
    const copied = { ...status(1), bios: { copied: 2 } };
    expect(texts(copied).slice(2)).toEqual(['Copied 2 BIOS files']);
    const unchanged = { ...status(1), bios: { copied: 0 } };
    expect(texts(unchanged)).toEqual(texts(status(1)));
  });

  it('reports multi-disc playlists before ES-DE', () => {
    const written = {
      ...status(2),
      playlists: { written: 1 },
      esde: { mediaCopied: 0, gamelistsWritten: 0 },
    };
    expect(texts(written).slice(2)).toEqual([
      'Wrote 1 multi-disc playlist',
      'ES-DE media was already up to date',
    ]);
    const failed = { ...status(2), playlists: { written: 0, error: 'Disk full' } };
    expect(texts(failed).slice(2)).toEqual(['Disk full']);
  });
});
