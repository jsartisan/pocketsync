import path from 'node:path';

import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';
import { getSystemDisplayName } from '@/utils/systems';
import { EMULATORS } from './catalog';
import type { LibraryPaths } from './libraryLayout';
import type { CpuArch, EmulatorId, HostId } from './types';

/** Machine facts the command depends on, kept out so building it stays pure. */
export interface LaunchPaths {
  homeDir: string;
  arch: CpuArch;
  /** The app bundle found on disk, or `null` when the emulator isn't installed. */
  appPath: string | null;
  /** Where the caller writes `appendConfig` before spawning. */
  appendConfigFile: string;
}

export interface LaunchCommand {
  command: string;
  args: string[];
  /** RetroArch settings layered over the user's own config for this launch only. */
  appendConfig: Record<string, string>;
  /** Save folders that must exist before the emulator starts. */
  createDirs: string[];
  /** The core the command loads, and where to fetch it when it is missing. */
  core: { file: string; downloadUrl: string };
}

export type LaunchError =
  | { kind: 'unsupported-host'; host: HostId; emulator: EmulatorId }
  | { kind: 'unsupported-system'; system: SystemCode }
  | { kind: 'emulator-not-installed'; emulator: EmulatorId };

export type LaunchPlan = { ok: true; launch: LaunchCommand } | { ok: false; error: LaunchError };

export function buildLaunchCommand(
  host: HostId,
  emulatorId: EmulatorId,
  rom: Pick<Rom, 'system' | 'filePath'>,
  layout: LibraryPaths,
  paths: LaunchPaths
): LaunchPlan {
  const emulator = EMULATORS[emulatorId];
  const spec = emulator.hosts[host];
  if (!spec) return { ok: false, error: { kind: 'unsupported-host', host, emulator: emulatorId } };
  const core = emulator.systems[rom.system]?.core;
  if (!core) return { ok: false, error: { kind: 'unsupported-system', system: rom.system } };
  if (!paths.appPath) {
    return { ok: false, error: { kind: 'emulator-not-installed', emulator: emulatorId } };
  }

  const saves = layout.saves(emulatorId, rom.system);
  const states = layout.states(emulatorId, rom.system);
  const coreFile = path.join(expandHome(spec.coresDir, paths.homeDir), `${core}_libretro.dylib`);

  return {
    ok: true,
    launch: {
      command: path.join(paths.appPath, spec.binary),
      args: ['-L', coreFile, '--appendconfig', paths.appendConfigFile, rom.filePath],
      appendConfig: {
        system_directory: layout.bios,
        savefile_directory: saves,
        savestate_directory: states,
        sort_savefiles_enable: 'false',
        sort_savestates_enable: 'false',
      },
      createDirs: [saves, states],
      core: { file: coreFile, downloadUrl: spec.coreDownload[paths.arch].replace('{core}', core) },
    },
  };
}

export function launchErrorMessage(error: LaunchError): string {
  switch (error.kind) {
    case 'unsupported-system':
      return `No emulator for ${getSystemDisplayName(error.system)} yet.`;
    case 'unsupported-host':
      return `${EMULATORS[error.emulator].name} can't run on this computer yet.`;
    case 'emulator-not-installed':
      return `${EMULATORS[error.emulator].name} isn't installed.`;
  }
}

export function expandHome(target: string, homeDir: string): string {
  return target.replace(/^~(?=\/)/, homeDir);
}

/** RetroArch's config syntax: one `key = "value"` per line. */
export function serializeRetroArchConfig(config: Record<string, string>): string {
  return Object.entries(config)
    .map(([key, value]) => `${key} = "${value}"\n`)
    .join('');
}
