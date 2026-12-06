import type { ImportFailure, ImportFailureKind, RomImportResult } from '@/types/electron-api';

/** A file the scan did not import, split for display. */
export type ImportedFile = {
  path: string;
  name: string;
  /** The folder it sits in, relative to the folder all reported files share. */
  folder: string;
  reason: string;
};

export type ProblemKind = Exclude<ImportFailureKind, 'duplicate'>;

export type ProblemGroup = {
  kind: ProblemKind;
  title: string;
  /** The reason every file in the group shares, shown once instead of on each row. */
  sharedReason: string | null;
  files: ImportedFile[];
};

export type ImportSummary = {
  added: number;
  duplicates: ImportedFile[];
  problems: ProblemGroup[];
  problemCount: number;
};

const problemTitles: Record<ProblemKind, (count: number) => string> = {
  archive: (count) =>
    count === 1 ? "1 archive couldn't be imported" : `${count} archives couldn't be imported`,
  unreadable: (count) =>
    count === 1 ? "1 file couldn't be read" : `${count} files couldn't be read`,
  other: (count) => (count === 1 ? '1 other problem' : `${count} other problems`),
};

const problemOrder: ProblemKind[] = ['unreadable', 'archive', 'other'];

function splitPath(path: string) {
  const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return { folder: path.slice(0, Math.max(cut, 0)), name: path.slice(cut + 1) };
}

/** The longest folder every path sits in, so rows can drop the part they all repeat. */
function commonFolder(paths: string[]) {
  const folders = paths.map((path) => splitPath(path).folder.split(/[/\\]/));
  if (folders.length === 0) return [];
  const shared = [...folders[0]];
  for (const parts of folders) {
    let length = 0;
    while (length < shared.length && parts[length] === shared[length]) length++;
    shared.length = length;
  }
  return shared;
}

function toFile(failure: ImportFailure, sharedDepth: number): ImportedFile {
  const { folder, name } = splitPath(failure.file);
  const relative = folder.split(/[/\\]/).slice(sharedDepth).join('/');
  return { path: failure.file, name, folder: relative, reason: failure.reason };
}

/** Null when the user canceled the folder picker, so there is nothing to report. */
export function summarizeImport(result: RomImportResult): ImportSummary | null {
  if (result.canceled) return null;

  const sharedDepth = commonFolder(result.failed.map((failure) => failure.file)).length;
  const duplicates: ImportedFile[] = [];
  const byKind = new Map<ProblemKind, ImportedFile[]>();
  for (const failure of result.failed) {
    const file = toFile(failure, sharedDepth);
    if (failure.kind === 'duplicate') {
      duplicates.push(file);
      continue;
    }
    const files = byKind.get(failure.kind) ?? [];
    files.push(file);
    byKind.set(failure.kind, files);
  }

  const problems: ProblemGroup[] = [];
  let problemCount = 0;
  for (const kind of problemOrder) {
    const files = byKind.get(kind);
    if (!files) continue;
    problemCount += files.length;
    const reasons = new Set(files.map((file) => file.reason));
    problems.push({
      kind,
      title: problemTitles[kind](files.length),
      sharedReason: reasons.size === 1 ? files[0].reason : null,
      files,
    });
  }

  return { added: result.totalProcessed, duplicates, problems, problemCount };
}
