import type { RomImportResult } from '@/types/electron-api';

export type ImportSummary = {
  successes: number;
  /** File names skipped because their content duplicates a ROM already in the library. */
  duplicates: string[];
  errors: string[];
};

const DUPLICATE_REASON = 'already exists (duplicate of';

/** Null when the user canceled the folder picker, so there is nothing to report. */
export function summarizeImport(result: RomImportResult): ImportSummary | null {
  if (result.canceled) return null;

  const duplicates: string[] = [];
  const errors: string[] = [];
  for (const failure of result.failed) {
    if (failure.reason.includes(DUPLICATE_REASON)) {
      duplicates.push(failure.file.split(/[/\\]/).pop() || failure.file);
      continue;
    }
    errors.push(`${failure.file}: ${failure.reason}`);
  }

  return { successes: result.totalProcessed, duplicates, errors };
}
