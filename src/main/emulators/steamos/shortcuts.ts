import CRC32 from 'crc-32';

import { parseBinaryVdf, serializeBinaryVdf, type VdfMap } from './binaryVdf';

/** Marks the shortcuts Pocketsync owns, so a rerun replaces them and leaves the user's own alone. */
export const POCKETSYNC_TAG = 'Pocketsync';

export interface SteamShortcut {
  appName: string;
  /** Stored quoted, as Steam does, because the app id is derived from it. */
  exe: string;
  startDir: string;
  launchOptions: string;
  icon?: string;
}

/**
 * The id Steam gives a non-Steam shortcut: CRC32 of exe + name with the top bit set. Grid art is
 * named after this unsigned value, and shortcuts.vdf stores the same bits as a signed int.
 */
export function shortcutAppId(shortcut: Pick<SteamShortcut, 'exe' | 'appName'>): number {
  return ((CRC32.str(shortcut.exe + shortcut.appName) | 0x80000000) >>> 0) as number;
}

function isOurs(entry: VdfMap): boolean {
  const tags = entry.tags;
  return typeof tags === 'object' && Object.values(tags).includes(POCKETSYNC_TAG);
}

function toEntry(shortcut: SteamShortcut): VdfMap {
  return {
    appid: shortcutAppId(shortcut) | 0,
    AppName: shortcut.appName,
    Exe: shortcut.exe,
    StartDir: shortcut.startDir,
    icon: shortcut.icon ?? '',
    ShortcutPath: '',
    LaunchOptions: shortcut.launchOptions,
    IsHidden: 0,
    AllowDesktopConfig: 1,
    AllowOverlay: 1,
    OpenVR: 0,
    Devkit: 0,
    DevkitGameID: '',
    DevkitOverrideAppID: 0,
    LastPlayTime: 0,
    FlatpakAppID: '',
    tags: { '0': POCKETSYNC_TAG },
  };
}

/** Replaces Pocketsync's shortcuts in a shortcuts.vdf, keeping every other entry in order. */
export function mergeShortcuts(current: Buffer | null, shortcuts: SteamShortcut[]): Buffer {
  const existing = current ? parseBinaryVdf(current).shortcuts : undefined;
  const kept = Object.values(typeof existing === 'object' ? existing : {}).filter(
    (entry): entry is VdfMap => typeof entry === 'object' && !isOurs(entry)
  );
  const all = [...kept, ...shortcuts.map(toEntry)];
  return serializeBinaryVdf({
    shortcuts: Object.fromEntries(all.map((entry, index) => [String(index), entry])),
  });
}
