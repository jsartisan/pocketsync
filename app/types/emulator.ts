import type { SystemCode } from './system';

/** An emulator Pocketsync launches games in and can install. */
export type EmulatorId =
  'retroarch' | 'ppsspp' | 'pcsx2' | 'aethersx2' | 'dolphin' | 'duckstation' | 'azahar' | 'eden';

/** Whether an emulator is ready on this device. `unavailable`: Pocketsync can't install it here yet. */
export type EmulatorState = 'installed' | 'missing' | 'unavailable';

export type EmulatorStatus = {
  id: EmulatorId;
  name: string;
  /** The library's systems this emulator plays. */
  systems: SystemCode[];
  state: EmulatorState;
};

/** The emulators the library's systems need on this device. */
export type EmulatorsOverview = {
  emulators: EmulatorStatus[];
  systemsWithoutEmulator: SystemCode[];
};

export type EmulatorInstallProgress = {
  emulatorId: EmulatorId;
  received: number;
  total: number | null;
};

/** One BIOS, key or firmware a system needs, and whether the library's bios folder has it. */
export type SystemFileStatus = {
  label: string;
  description: string;
  required: boolean;
  present: boolean;
};

export type SystemFiles = {
  system: SystemCode;
  files: SystemFileStatus[];
};

/** What adding picked files did: paths written inside the bios folder, and names not recognised. */
export type AddSystemFilesResult = {
  added: string[];
  unrecognised: string[];
};
