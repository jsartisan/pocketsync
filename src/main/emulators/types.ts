import type { EmulatorId as AnyEmulatorId } from '@/types/emulator';
import type { SystemCode } from '@/types/system';

/** The Electron build plays every system, PSP included, in RetroArch. */
export type EmulatorId = Extract<AnyEmulatorId, 'retroarch'>;

/** A computer Pocketsync launches games on. */
export type HostId = 'macos';

/** CPU architectures as Node's `process.arch` names them. */
export type CpuArch = 'arm64' | 'x64';

/** Where to get the emulator itself. A `dmg` holds the app bundle at its root, named like `appPaths`. */
export type InstallSource =
  { kind: 'dmg'; url: string } | { kind: 'flatpak'; appId: string; scope: 'user' | 'system' };

export interface HostSpec {
  /**
   * Where the app bundle may be installed, in the order installs try them. Any one present means
   * the emulator is installed. `~` stands for the user's home folder.
   */
  appPaths: string[];
  /** The executable, relative to `appPath`. */
  binary: string;
  /** Where the emulator loads libretro cores from. `~` stands for the user's home folder. */
  coresDir: string;
  /** Core download URL per architecture. `{core}` stands for the core's name. */
  coreDownload: Record<CpuArch, string>;
  install?: InstallSource;
}

/** An emulator installed from Flathub, as on SteamOS, whose root filesystem is read-only. */
export interface FlatpakHostSpec {
  install: Extract<InstallSource, { kind: 'flatpak' }>;
  /** Where the Flatpak loads libretro cores from. `~` stands for the user's home folder. */
  coresDir: string;
  /** x86_64 Linux core download URL. `{core}` stands for the core's name. */
  coreDownload: string;
}

export interface EmulatorDef {
  id: EmulatorId;
  name: string;
  /** The systems it plays. `core` names the libretro core for RetroArch. */
  systems: Partial<Record<SystemCode, { core?: string }>>;
  hosts: { macos?: HostSpec; steamos?: FlatpakHostSpec };
}
