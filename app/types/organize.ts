import type { SystemCode } from './system';

/** One file's move, as `/`-separated paths relative to the library folder. */
export type FileMove = {
  from: string;
  to: string;
};

/** Files that move together: a game with its tracks, discs, saves and media, or one BIOS file. */
export type PlannedUnit = {
  kind: 'game' | 'bios';
  system: SystemCode | null;
  moves: FileMove[];
  renamed: boolean;
};

/** A file Organize recognised but leaves where it is, and why. */
export type LeftInPlace = {
  path: string;
  reason: string;
};

/** What Organize would do to the library folder. Nothing has moved yet. */
export type OrganizePlan = {
  id: string;
  root: string;
  units: PlannedUnit[];
  inPlace: number;
  left: LeftInPlace[];
  /** At most 500 of the files Organize can't place. `unknownCount` has the total. */
  unknown: string[];
  unknownCount: number;
};

export type OrganizeResult = {
  movedFiles: number;
  movedUnits: number;
  failed: LeftInPlace[];
};

export type OrganizeUndoResult = {
  restored: number;
  skipped: string[];
};

/** The latest run that can still be undone. `at` is its start time in milliseconds. */
export type LastOrganize = {
  id: string;
  files: number;
  at: number;
};
