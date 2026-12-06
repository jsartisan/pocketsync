import path from 'node:path';
import fs from 'node:fs/promises';

import type { Rom } from '@/types/rom';
import { ESDE_SYSTEM_FOLDERS } from '@/utils/esde';

const API = 'https://www.steamgriddb.com/api/v2';

/**
 * The art Steam shows for a library entry, as SteamGridDB serves it. A Steam shortcut's files
 * in `userdata/<id>/config/grid/` are `<appid>p` (grid), `<appid>` (capsule), `<appid>_hero`,
 * `<appid>_logo` and `<appid>_icon`.
 */
export const STEAM_ART = {
  grid: { endpoint: 'grids', query: 'dimensions=600x900,660x930&mimes=image/png,image/jpeg' },
  capsule: { endpoint: 'grids', query: 'dimensions=920x430,460x215&mimes=image/png,image/jpeg' },
  hero: { endpoint: 'heroes', query: 'mimes=image/png,image/jpeg' },
  logo: { endpoint: 'logos', query: 'mimes=image/png' },
  icon: { endpoint: 'icons', query: 'mimes=image/png' },
} as const;

export type SteamArtKind = keyof typeof STEAM_ART;
export const STEAM_ART_KINDS = Object.keys(STEAM_ART) as SteamArtKind[];

const EXTENSIONS = ['.png', '.jpg'] as const;

type Fetch = typeof fetch;
type SgdbResponse<T> = { success: boolean; data: T };

const steamArtDir = (mediaRoot: string, rom: Pick<Rom, 'system'>, kind: SteamArtKind) =>
  path.join(mediaRoot, ESDE_SYSTEM_FOLDERS[rom.system], 'steam', kind);

/**
 * The Steam art on disk for a ROM, by kind. Files sit in
 * `media/<es-de system>/steam/<kind>/<rom base name>.<png|jpg>`, the same base-name rule as covers.
 */
export async function steamGridArtPaths(
  mediaRoot: string,
  rom: Pick<Rom, 'system' | 'filename'>
): Promise<Partial<Record<SteamArtKind, string>>> {
  const base = path.parse(rom.filename).name;
  const found: Partial<Record<SteamArtKind, string>> = {};
  for (const kind of STEAM_ART_KINDS) {
    for (const ext of EXTENSIONS) {
      const file = path.join(steamArtDir(mediaRoot, rom, kind), `${base}${ext}`);
      const exists = await fs.access(file).then(
        () => true,
        () => false
      );
      if (!exists) continue;
      found[kind] = file;
      break;
    }
  }
  return found;
}

/** The title SteamGridDB knows a game by: the display name without region or dump tags. */
export const searchTerm = (rom: Pick<Rom, 'displayName'>) =>
  rom.displayName
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export class SteamGridDbAuthError extends Error {
  constructor() {
    super('SteamGridDB rejected the API key.');
  }
}

export function createSteamGridDbClient(apiKey: string, fetchImpl: Fetch) {
  const get = async <T>(url: string): Promise<T | null> => {
    const response = await fetchImpl(url, { headers: { Authorization: `Bearer ${apiKey}` } });
    if (response.status === 401) throw new SteamGridDbAuthError();
    if (!response.ok) return null;
    const body = (await response.json()) as SgdbResponse<T>;
    return body.success ? body.data : null;
  };

  return {
    async findGameId(term: string): Promise<number | null> {
      const games = await get<{ id: number }[]>(
        `${API}/search/autocomplete/${encodeURIComponent(term)}`
      );
      return games?.[0]?.id ?? null;
    },

    /** The top-voted image of a kind, or null when the game has none. */
    async bestImageUrl(gameId: number, kind: SteamArtKind): Promise<string | null> {
      const { endpoint, query } = STEAM_ART[kind];
      const images = await get<{ url: string }[]>(
        `${API}/${endpoint}/game/${gameId}?${query}&nsfw=false&humor=false`
      );
      return images?.[0]?.url ?? null;
    },
  };
}

export type SteamGridDbClient = ReturnType<typeof createSteamGridDbClient>;

/**
 * Downloads each Steam art kind the ROM is missing. Returns how many kinds it has afterwards.
 * Throws SteamGridDbAuthError so a bad key stops the run instead of failing every game.
 */
export async function downloadSteamArt(
  rom: Rom,
  mediaRoot: string,
  client: SteamGridDbClient,
  fetchImpl: Fetch
): Promise<number> {
  const existing = await steamGridArtPaths(mediaRoot, rom);
  const missing = STEAM_ART_KINDS.filter((kind) => !existing[kind]);
  if (missing.length === 0) return STEAM_ART_KINDS.length;

  const gameId = await client.findGameId(searchTerm(rom));
  if (gameId === null) return STEAM_ART_KINDS.length - missing.length;

  let have = STEAM_ART_KINDS.length - missing.length;
  const base = path.parse(rom.filename).name;
  for (const kind of missing) {
    const url = await client.bestImageUrl(gameId, kind);
    if (!url) continue;
    const response = await fetchImpl(url);
    if (!response.ok) continue;
    const ext = path.extname(new URL(url).pathname).toLowerCase() === '.png' ? '.png' : '.jpg';
    const file = path.join(steamArtDir(mediaRoot, rom, kind), `${base}${ext}`);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(`${file}.part`, Buffer.from(await response.arrayBuffer()));
    await fs.rename(`${file}.part`, file);
    have++;
  }
  return have;
}
