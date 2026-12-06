/** One side's copy of a save: its size, and when it was last written in epoch milliseconds. */
export interface SaveCopy {
  size: number;
  modified?: number | null;
}

/** A save or state changed on both the device and the library since they last synced. */
export interface SaveConflict {
  /** The file's path in the library's Emulation folder, such as `saves/retroarch/gba/Emerald.srm`. */
  key: string;
  library?: SaveCopy | null;
  device?: SaveCopy | null;
}

export interface SaveFailure {
  key: string;
  message: string;
}

/** What a save sync did, or would do when previewed. */
export interface SavesReport {
  /** False when the device's profile names no save folders. */
  supported: boolean;
  toLibrary: number;
  toDevice: number;
  conflicts: SaveConflict[];
  failed: SaveFailure[];
}

export type SaveSide = 'library' | 'device';

export interface SaveLocation {
  emulator: string;
  kind: 'saves' | 'states';
  /**
   * Path on the device, with `{folderName}` for the system's ROM folder and `{saveFolder}` for
   * the system mapping's `saveFolder`.
   */
  path: string;
}
