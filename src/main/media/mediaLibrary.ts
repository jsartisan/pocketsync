import path from 'node:path';
import fs from 'node:fs/promises';
import logger from 'electron-log/main';

import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';
import type { MediaDownloadStatus } from '@/types/media';
import { ESDE_SYSTEM_FOLDERS } from '@/utils/esde';

import {
  BOXART_FOLDER,
  LIBRETRO_PLAYLISTS,
  MEDIA_KINDS,
  boxartTreeUrl,
  buildThumbnailIndex,
  candidateNames,
  matchThumbnail,
  thumbnailName,
  thumbnailUrl,
  type MediaKind,
  type ThumbnailIndex,
} from './libretro';
import { SteamGridDbAuthError, downloadSteamArt, type SteamGridDbClient } from './steamgriddb';

const log = logger.scope('media');

const INDEX_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const CONCURRENCY = 4;

export type MediaDirs = {
  /** `<library>/media`, laid out as `<es-de system>/<kind>/<rom base name>.png`. */
  mediaRoot: string;
  /** Where downloaded thumbnail indexes are cached between runs. */
  cacheDir: string;
};

type Fetch = typeof fetch;

/** ES-DE names media after the game file without its extension. */
export const mediaFilePath = (
  mediaRoot: string,
  rom: Pick<Rom, 'system' | 'filename'>,
  kind: MediaKind
) =>
  path.join(
    mediaRoot,
    ESDE_SYSTEM_FOLDERS[rom.system],
    kind,
    `${path.parse(rom.filename).name}.png`
  );

const exists = (file: string) =>
  fs.access(file).then(
    () => true,
    () => false
  );

async function fetchBoxartNames(playlist: string, fetchImpl: Fetch): Promise<string[]> {
  const headers = { Accept: 'application/vnd.github+json' };
  const root = await fetchImpl(boxartTreeUrl(playlist), { headers });
  if (!root.ok) throw new Error(`GitHub answered ${root.status} for ${playlist}`);
  const { tree } = (await root.json()) as { tree: { path: string; sha: string }[] };
  const folder = tree.find((entry) => entry.path === BOXART_FOLDER);
  if (!folder) return [];
  const listing = await fetchImpl(boxartTreeUrl(playlist).replace(/master$/, folder.sha), {
    headers,
  });
  if (!listing.ok) throw new Error(`GitHub answered ${listing.status} for ${playlist}`);
  const body = (await listing.json()) as { tree: { path: string }[] };
  const names: string[] = [];
  for (const entry of body.tree) {
    if (!entry.path.endsWith('.png')) continue;
    names.push(entry.path.slice(0, -'.png'.length));
  }
  return names;
}

/**
 * The playlist's box-art names, cached for a week. Null when GitHub can't be reached or rate
 * limits us (60 calls an hour without a token); matching then falls back to exact names.
 */
async function loadIndex(
  playlist: string,
  cacheDir: string,
  fetchImpl: Fetch
): Promise<ThumbnailIndex | null> {
  const cacheFile = path.join(cacheDir, `${thumbnailName(playlist)}.json`);
  const cached = await fs
    .readFile(cacheFile, 'utf8')
    .then((raw) => JSON.parse(raw) as { fetchedAt: number; names: string[] })
    .catch(() => null);
  if (cached && Date.now() - cached.fetchedAt < INDEX_MAX_AGE_MS) {
    return buildThumbnailIndex(cached.names);
  }
  try {
    const names = await fetchBoxartNames(playlist, fetchImpl);
    await fs.mkdir(cacheDir, { recursive: true });
    await fs.writeFile(cacheFile, JSON.stringify({ fetchedAt: Date.now(), names }));
    return buildThumbnailIndex(names);
  } catch (error) {
    log.warn(`Could not list libretro thumbnails for ${playlist}:`, error);
    return cached ? buildThumbnailIndex(cached.names) : null;
  }
}

async function downloadTo(url: string, file: string, fetchImpl: Fetch): Promise<boolean> {
  const response = await fetchImpl(url);
  if (!response.ok) return false;
  const bytes = Buffer.from(await response.arrayBuffer());
  await fs.mkdir(path.dirname(file), { recursive: true });
  const partial = `${file}.part`;
  await fs.writeFile(partial, bytes);
  await fs.rename(partial, file);
  return true;
}

/** Downloads every missing image for one ROM. True when the ROM ends up with a cover. */
async function downloadRomMedia(
  rom: Rom,
  dirs: MediaDirs,
  indexes: Map<string, ThumbnailIndex | null>,
  fetchImpl: Fetch
): Promise<boolean> {
  const coverFile = mediaFilePath(dirs.mediaRoot, rom, 'covers');
  if (await exists(coverFile)) return true;

  for (const playlist of LIBRETRO_PLAYLISTS[rom.system]) {
    const index = indexes.get(playlist);
    const names = index
      ? [matchThumbnail(index, rom)].filter((name) => name !== null)
      : candidateNames(rom);
    for (const name of names) {
      if (!(await downloadTo(thumbnailUrl(playlist, 'covers', name), coverFile, fetchImpl))) {
        continue;
      }
      for (const kind of MEDIA_KINDS) {
        const file = mediaFilePath(dirs.mediaRoot, rom, kind);
        if (kind === 'covers' || (await exists(file))) continue;
        await downloadTo(thumbnailUrl(playlist, kind, name), file, fetchImpl);
      }
      return true;
    }
  }
  return false;
}

/**
 * Fills the library's media folder from libretro-thumbnails, plus Steam library art from
 * SteamGridDB when a client is given. Images already on disk are kept,
 * so a second run only fetches what is still missing.
 */
export async function downloadLibraryMedia(
  roms: Rom[],
  dirs: MediaDirs,
  onProgress: (status: MediaDownloadStatus) => void,
  { fetchImpl = fetch, steam }: { fetchImpl?: Fetch; steam?: SteamGridDbClient } = {}
): Promise<MediaDownloadStatus> {
  const status: MediaDownloadStatus = {
    total: roms.length,
    processed: 0,
    found: 0,
    missing: [],
    steam: steam ? { found: 0 } : null,
  };
  let steamClient = steam;
  onProgress(structuredClone(status));

  const playlists = new Set<string>();
  for (const rom of roms) {
    for (const playlist of LIBRETRO_PLAYLISTS[rom.system]) playlists.add(playlist);
  }
  const indexes = new Map<string, ThumbnailIndex | null>();
  for (const playlist of playlists) {
    indexes.set(playlist, await loadIndex(playlist, dirs.cacheDir, fetchImpl));
  }

  const queue = [...roms];
  const worker = async () => {
    for (let rom = queue.shift(); rom; rom = queue.shift()) {
      const found = await downloadRomMedia(rom, dirs, indexes, fetchImpl).catch((error) => {
        log.warn(`Media download failed for ${rom.filename}:`, error);
        return false;
      });
      if (steamClient && status.steam) {
        const kinds = await downloadSteamArt(rom, dirs.mediaRoot, steamClient, fetchImpl).catch(
          (error: unknown) => {
            if (error instanceof SteamGridDbAuthError) {
              steamClient = undefined;
              if (status.steam) status.steam.error = error.message;
            } else {
              log.warn(`Steam art download failed for ${rom.filename}:`, error);
            }
            return 0;
          }
        );
        if (kinds > 0) status.steam.found++;
      }
      status.processed++;
      if (found) status.found++;
      else status.missing.push(rom.id);
      onProgress(structuredClone(status));
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  log.info(`Media download finished: ${status.found} of ${status.total} games have covers`);
  return status;
}

/** Each ROM with a cover on disk, mapped to the cover's modified time so a new file busts caches. */
export async function listCovers(roms: Rom[], mediaRoot: string): Promise<Record<string, number>> {
  const covers: Record<string, number> = {};
  const folders = new Map<SystemCode, Map<string, number>>();
  for (const rom of roms) {
    let files = folders.get(rom.system);
    if (!files) {
      files = await readCoverFolder(path.dirname(mediaFilePath(mediaRoot, rom, 'covers')));
      folders.set(rom.system, files);
    }
    const mtime = files.get(path.basename(mediaFilePath(mediaRoot, rom, 'covers')));
    if (mtime !== undefined) covers[rom.id] = mtime;
  }
  return covers;
}

async function readCoverFolder(dir: string): Promise<Map<string, number>> {
  const files = new Map<string, number>();
  const entries = await fs.readdir(dir).catch(() => []);
  for (const name of entries) {
    if (!name.endsWith('.png')) continue;
    const stat = await fs.stat(path.join(dir, name));
    files.set(name, Math.round(stat.mtimeMs));
  }
  return files;
}
