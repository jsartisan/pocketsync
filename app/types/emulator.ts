import type { SystemCode } from './system';

/** An emulator Pokketsync launches games in and can install. */
export type EmulatorId =
  | 'retroarch'
  | 'ppsspp'
  | 'pcsx2'
  | 'aethersx2'
  | 'armsx2'
  | 'dolphin'
  | 'duckstation'
  | 'azahar'
  | 'eden'
  | 'cemu';

/**
 * Whether an emulator is ready on this device. `update-available`: installed, with a newer official
 * release to install. `unavailable`: Pokketsync can't install it here yet.
 */
export type EmulatorState = 'installed' | 'update-available' | 'missing' | 'unavailable';

export type EmulatorStatus = {
  id: EmulatorId;
  name: string;
  /** The library's systems this emulator plays. */
  systems: SystemCode[];
  state: EmulatorState;
  /** The version the installed emulator reports, when it reports one. */
  installedVersion: string | null;
  /** The newer release, set when `state` is `update-available`. */
  latestVersion: string | null;
  /** A step to take in the emulator itself before games run, such as downloading RetroArch cores. */
  note: string | null;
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

/** The face button that confirms in menus: the bottom one (Xbox layout) or the right one (Nintendo). */
export type AcceptButton = 'south' | 'east';

export type SetupStatus = {
  /** Bytes free where installed games go, or `null` when the device doesn't say. */
  freeBytes: number | null;
  acceptButton: AcceptButton;
};
