import path from 'node:path';

import type { SystemCode } from '@/types/system';
import { EMULATORS } from '../catalog';
import { mergeEsdeSettings, mergeRetroArchConfig } from './configFiles';

/** One idempotent step of setting up a Steam Deck. Running the plan twice converges. */
export type SetupStep =
  | { kind: 'run'; label: string; command: string; args: string[] }
  | {
      kind: 'download';
      label: string;
      url: string;
      dest: string;
      md5?: string;
      executable?: boolean;
    }
  | { kind: 'download-zip'; label: string; url: string; dir: string; expect: string }
  | { kind: 'edit'; label: string; file: string; apply: (current: string | null) => string }
  | { kind: 'edit-bytes'; label: string; file: string; apply: (current: Buffer | null) => Buffer }
  | { kind: 'copy'; label: string; files: { from: string; to: string }[] };

export interface DeckSetupInput {
  homeDir: string;
  /** Folder that holds Emulation/, the device's sync root. */
  root: string;
  esde: { url: string; md5: string };
  /** Systems in the library, so only their cores are fetched. */
  systems: SystemCode[];
}

const ESDE_APPIMAGE = 'Applications/ES-DE.AppImage';

export function planDeckSetup({ homeDir, root, esde, systems }: DeckSetupInput): SetupStep[] {
  const emulation = path.join(root, 'Emulation');
  const retroarch = EMULATORS.retroarch;
  const spec = retroarch.hosts.steamos!;
  const appId = spec.install.appId;
  const coresDir = spec.coresDir.replace(/^~/, homeDir);
  const retroarchConfig = path.join(path.dirname(coresDir), 'retroarch.cfg');

  const cores = [...new Set(systems.map((system) => retroarch.systems[system]?.core))]
    .filter((core): core is string => Boolean(core))
    .sort();

  return [
    {
      kind: 'run',
      label: 'Add the Flathub app store',
      command: 'flatpak',
      args: [
        'remote-add',
        '--user',
        '--if-not-exists',
        'flathub',
        'https://dl.flathub.org/repo/flathub.flatpakrepo',
      ],
    },
    {
      kind: 'run',
      label: 'Install RetroArch',
      command: 'flatpak',
      args: ['install', '--user', '--noninteractive', '--or-update', 'flathub', appId],
    },
    ...cores.map((core): SetupStep => ({
      kind: 'download-zip',
      label: `Download the ${core} core`,
      url: spec.coreDownload.replace('{core}', core),
      dir: coresDir,
      expect: `${core}_libretro.so`,
    })),
    {
      kind: 'edit',
      label: 'Point RetroArch at Emulation/bios, saves and states',
      file: retroarchConfig,
      apply: (current) =>
        mergeRetroArchConfig(current, {
          system_directory: path.join(emulation, 'bios'),
          savefile_directory: path.join(emulation, 'saves', 'retroarch'),
          savestate_directory: path.join(emulation, 'states', 'retroarch'),
          sort_savefiles_by_content_enable: 'true',
          sort_savestates_by_content_enable: 'true',
        }),
    },
    {
      kind: 'download',
      label: 'Install ES-DE',
      url: esde.url,
      dest: path.join(homeDir, ESDE_APPIMAGE),
      md5: esde.md5,
      executable: true,
    },
    {
      kind: 'edit',
      label: 'Point ES-DE at Emulation/roms and its media',
      file: path.join(homeDir, 'ES-DE', 'settings', 'es_settings.xml'),
      apply: (current) =>
        mergeEsdeSettings(current, {
          ROMDirectory: path.join(emulation, 'roms'),
          MediaDirectory: path.join(emulation, 'tools', 'downloaded_media'),
        }),
    },
  ];
}

/** Picks the Steam Deck build from ES-DE's latest_release.json. */
export function esdeSteamDeckPackage(release: unknown): { url: string; md5: string } {
  const packages = (release as { stable?: { packages?: unknown } })?.stable?.packages;
  const match = Array.isArray(packages)
    ? packages.find((entry) => entry?.name === 'LinuxSteamDeckAppImage')
    : undefined;
  if (typeof match?.url !== 'string' || typeof match?.md5 !== 'string') {
    throw new Error('ES-DE release info has no Steam Deck AppImage.');
  }
  return { url: match.url, md5: match.md5 };
}
