import path from 'node:path';

import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';

/** The image kinds the library keeps, named after ES-DE's downloaded_media folders. */
export const MEDIA_KINDS = ['covers', 'screenshots', 'titlescreens'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

const LIBRETRO_FOLDERS: Record<MediaKind, string> = {
  covers: 'Named_Boxarts',
  screenshots: 'Named_Snaps',
  titlescreens: 'Named_Titles',
};

/**
 * libretro-thumbnails playlists that may hold a system's games, best first. Each is a GitHub
 * repo under github.com/libretro-thumbnails, named after the playlist with spaces as `_`.
 */
export const LIBRETRO_PLAYLISTS: Record<SystemCode, string[]> = {
  nes: ['Nintendo - Nintendo Entertainment System'],
  snes: ['Nintendo - Super Nintendo Entertainment System'],
  vb: ['Nintendo - Virtual Boy'],
  n64: ['Nintendo - Nintendo 64'],
  gc: ['Nintendo - GameCube'],
  wii: ['Nintendo - Wii'],
  wiiu: ['Nintendo - Wii U'],
  // libretro-thumbnails has no Switch playlist.
  switch: [],
  gb: ['Nintendo - Game Boy'],
  gbc: ['Nintendo - Game Boy Color'],
  gba: ['Nintendo - Game Boy Advance'],
  nds: ['Nintendo - Nintendo DS'],
  ndsi: ['Nintendo - Nintendo DSi', 'Nintendo - Nintendo DS'],
  n3ds: ['Nintendo - Nintendo 3DS'],
  ngp: ['SNK - Neo Geo Pocket Color', 'SNK - Neo Geo Pocket'],
  genesis: ['Sega - Mega Drive - Genesis'],
  sms: ['Sega - Master System - Mark III'],
  gg: ['Sega - Game Gear'],
  psx: ['Sony - PlayStation'],
  ps2: ['Sony - PlayStation 2'],
  psp: ['Sony - PlayStation Portable'],
  lynx: ['Atari - Lynx'],
  atari2600: ['Atari - 2600'],
  pce: ['NEC - PC Engine - TurboGrafx 16'],
  msx: ['Microsoft - MSX', 'Microsoft - MSX2'],
  ws: ['Bandai - WonderSwan Color', 'Bandai - WonderSwan'],
  arcade: ['MAME', 'FBNeo - Arcade Games'],
};

export const playlistRepo = (playlist: string) => playlist.replaceAll(' ', '_');

/** libretro names thumbnails after the game, with characters that are unsafe in file names as `_`. */
export const thumbnailName = (gameName: string) => gameName.replace(/[&*/:`<>?\\|"]/g, '_');

export const thumbnailUrl = (playlist: string, kind: MediaKind, name: string) =>
  `https://raw.githubusercontent.com/libretro-thumbnails/${playlistRepo(playlist)}/master/` +
  `${LIBRETRO_FOLDERS[kind]}/${encodeURIComponent(name)}.png`;

export const boxartTreeUrl = (playlist: string) =>
  `https://api.github.com/repos/libretro-thumbnails/${playlistRepo(playlist)}/git/trees/master`;

export const BOXART_FOLDER = LIBRETRO_FOLDERS.covers;

/** Names libretro might file this ROM under, most specific first. */
export function candidateNames(rom: Pick<Rom, 'filename' | 'romFilename' | 'displayName'>) {
  const names = [
    path.parse(rom.filename).name,
    path.parse(rom.romFilename).name,
    rom.displayName,
  ].map(thumbnailName);
  return [...new Set(names)];
}

/** Lowercase, tags and punctuation dropped, a trailing ", The" moved away: "zelda" for "Legend of Zelda, The (USA)". */
export function normalizeTitle(name: string) {
  return name
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .toLowerCase()
    .replace(/&|_/g, ' and ')
    .replace(/,\s*the\b|^\s*the\s+/g, ' ')
    .replace(/[^a-z0-9]+/g, '');
}

const UNWANTED_TAGS = /\((?:beta|proto|demo|sample|kiosk|pirate|hack)[^)]*\)/i;
const REGION_ORDER = ['USA', 'World', 'Europe', 'Japan'];

function rankName(name: string, region: string) {
  let rank = 0;
  if (UNWANTED_TAGS.test(name)) rank += 100;
  const regionTags = /\(([^)]*)\)/.exec(name)?.[1] ?? '';
  if (region !== 'Unknown' && regionTags.includes(region)) return rank;
  const order = REGION_ORDER.findIndex((r) => regionTags.includes(r));
  return rank + 1 + (order === -1 ? REGION_ORDER.length : order);
}

export type ThumbnailIndex = {
  names: ReadonlySet<string>;
  byTitle: ReadonlyMap<string, string[]>;
};

export function buildThumbnailIndex(names: Iterable<string>): ThumbnailIndex {
  const set = new Set<string>();
  const byTitle = new Map<string, string[]>();
  for (const name of names) {
    set.add(name);
    const key = normalizeTitle(name);
    if (!key) continue;
    const list = byTitle.get(key);
    if (list) list.push(name);
    else byTitle.set(key, [name]);
  }
  return { names: set, byTitle };
}

/** The thumbnail name for a ROM: an exact file-name match, else the best same-title entry. */
export function matchThumbnail(
  index: ThumbnailIndex,
  rom: Pick<Rom, 'filename' | 'romFilename' | 'displayName' | 'region'>
): string | null {
  const candidates = candidateNames(rom);
  for (const name of candidates) {
    if (index.names.has(name)) return name;
  }
  for (const name of candidates) {
    const matches = index.byTitle.get(normalizeTitle(name));
    if (!matches) continue;
    return matches.toSorted((a, b) => rankName(a, rom.region) - rankName(b, rom.region))[0];
  }
  return null;
}
