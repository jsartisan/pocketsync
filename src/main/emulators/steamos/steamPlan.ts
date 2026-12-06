import path from 'node:path';

import type { SystemCode } from '@/types/system';
import type { SteamArtKind } from '@main/media/steamgriddb';
import { EMULATORS } from '../catalog';
import type { SetupStep } from './plan';
import { mergeShortcuts, shortcutAppId, type SteamShortcut } from './shortcuts';

export interface SteamGame {
  appName: string;
  system: SystemCode;
  /** The ROM on the Deck, where RetroArch opens it. */
  romPath: string;
  /** Library art files by kind, as steamGridArtPaths returns them. */
  art: Partial<Record<SteamArtKind, string>>;
}

export interface SteamShortcutsInput {
  homeDir: string;
  /** Each signed-in Steam account's `userdata/<id>/config` folder. */
  steamConfigDirs: string[];
  games: SteamGame[];
}

const GRID_SUFFIX: Record<SteamArtKind, string> = {
  grid: 'p',
  capsule: '',
  hero: '_hero',
  logo: '_logo',
  icon: '_icon',
};

const quote = (value: string) => `"${value}"`;

/** One shortcut per game that RetroArch can play, launching it straight into its core. */
export function planSteamShortcuts({ homeDir, steamConfigDirs, games }: SteamShortcutsInput) {
  const retroarch = EMULATORS.retroarch;
  const spec = retroarch.hosts.steamos!;
  const coresDir = spec.coresDir.replace(/^~/, homeDir);

  const entries: { game: SteamGame; shortcut: SteamShortcut }[] = [];
  for (const game of games) {
    const core = retroarch.systems[game.system]?.core;
    if (!core) continue;
    const corePath = path.join(coresDir, `${core}_libretro.so`);
    entries.push({
      game,
      shortcut: {
        appName: game.appName,
        exe: quote('flatpak'),
        startDir: quote(homeDir),
        launchOptions: `run ${spec.install.appId} -L ${quote(corePath)} ${quote(game.romPath)}`,
      },
    });
  }

  return steamConfigDirs.flatMap((configDir): SetupStep[] => {
    const gridDir = path.join(configDir, 'grid');
    const withIcons = entries.map(({ game, shortcut }) => {
      const icon = game.art.icon;
      if (!icon) return shortcut;
      const appId = shortcutAppId(shortcut);
      return { ...shortcut, icon: path.join(gridDir, `${appId}_icon${path.extname(icon)}`) };
    });
    return [
      {
        kind: 'edit-bytes',
        label: `Add ${entries.length} ${entries.length === 1 ? 'game' : 'games'} to Steam account ${path.basename(path.dirname(configDir))}`,
        file: path.join(configDir, 'shortcuts.vdf'),
        apply: (current) => mergeShortcuts(current, withIcons),
      },
      ...entries
        .filter(({ game }) => Object.keys(game.art).length > 0)
        .map(({ game, shortcut }): SetupStep => {
          const appId = shortcutAppId(shortcut);
          return {
            kind: 'copy',
            label: `Add Steam art for ${game.appName}`,
            files: Object.entries(game.art).map(([kind, from]) => ({
              from,
              to: path.join(
                gridDir,
                `${appId}${GRID_SUFFIX[kind as SteamArtKind]}${path.extname(from)}`
              ),
            })),
          };
        }),
    ];
  });
}
