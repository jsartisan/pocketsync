import type { SystemCode } from '@/types/system';

/** A computer Pocketsync launches games on. */
export type HostId = 'macos';

export type EmulatorId = 'retroarch';

/** CPU architectures as Node's `process.arch` names them. */
export type CpuArch = 'arm64' | 'x64';

/** Where to get the emulator itself. Unused until emulator installs land. */
export type InstallSource =
  { kind: 'dmg'; url: string } | { kind: 'flatpak'; appId: string; scope: 'user' | 'system' };

export interface HostSpec {
  /** The installed app bundle, whose presence means the emulator is installed. */
  appPath: string;
  /** The executable, relative to `appPath`. */
  binary: string;
  /** Where the emulator loads libretro cores from. `~` stands for the user's home folder. */
  coresDir: string;
  /** Core download URL per architecture. `{core}` stands for the core's name. */
  coreDownload: Record<CpuArch, string>;
  install?: InstallSource;
}

export interface EmulatorDef {
  id: EmulatorId;
  name: string;
  /** The systems it plays. `core` names the libretro core for RetroArch. */
  systems: Partial<Record<SystemCode, { core?: string }>>;
  hosts: Partial<Record<HostId, HostSpec>>;
}
