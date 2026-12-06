import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron-log/main', () => ({
  default: { scope: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) },
}));

import { downloadLibraryMedia } from './mediaLibrary';
import { createSteamGridDbClient, searchTerm, steamGridArtPaths } from './steamgriddb';
import type { Rom } from '@/types/rom';

const API = 'https://www.steamgriddb.com/api/v2';
const CDN = 'https://cdn2.steamgriddb.com';

const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data }));

/** SteamGridDB with one game (id 7, "Super Metroid") that has a grid, a hero and a logo. */
function fakeSteamGridDb(apiKey = 'good-key') {
  const requests: string[] = [];
  const fetchImpl = vi.fn(
    async (input: string | URL | Request, init?: Parameters<typeof fetch>[1]) => {
      const url = String(input);
      requests.push(url);
      if (url.startsWith(CDN)) return new Response(Buffer.from(path.basename(url)));
      if (url.startsWith(API)) {
        const auth = new Headers(init?.headers).get('Authorization');
        if (auth !== `Bearer ${apiKey}`) return new Response(null, { status: 401 });
      }
      if (url === `${API}/search/autocomplete/Super%20Metroid`) return ok([{ id: 7 }, { id: 8 }]);
      if (url.startsWith(`${API}/grids/game/7?dimensions=600x900`))
        return ok([{ url: `${CDN}/grid/a.png` }]);
      if (url.startsWith(`${API}/grids/game/7?dimensions=920x430`)) return ok([]);
      if (url.startsWith(`${API}/heroes/game/7`)) return ok([{ url: `${CDN}/hero/b.jpg` }]);
      if (url.startsWith(`${API}/logos/game/7`)) return ok([{ url: `${CDN}/logo/c.png` }]);
      if (url.startsWith(`${API}/icons/game/7`)) return ok([]);
      return ok([]);
    }
  );
  return { fetchImpl: fetchImpl as unknown as typeof fetch, requests };
}

const rom = {
  id: '1',
  system: 'snes',
  filename: 'sm.sfc',
  romFilename: 'sm.sfc',
  displayName: 'Super Metroid (USA) [!]',
  region: 'USA',
} as Rom;

let mediaRoot: string;
beforeEach(async () => {
  mediaRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'pocketsync-sgdb-'));
});
afterEach(() => fs.rm(mediaRoot, { recursive: true, force: true }));

const run = (fetchImpl: typeof fetch, apiKey: string) =>
  downloadLibraryMedia([rom], { mediaRoot, cacheDir: path.join(mediaRoot, 'cache') }, () => {}, {
    fetchImpl,
    steam: createSteamGridDbClient(apiKey, fetchImpl),
  });

describe('Steam art from SteamGridDB', () => {
  it('saves each kind the game has under media/<system>/steam/<kind>/', async () => {
    const { fetchImpl } = fakeSteamGridDb();

    const status = await run(fetchImpl, 'good-key');

    expect(status.steam).toEqual({ found: 1 });
    const art = await steamGridArtPaths(mediaRoot, rom);
    expect(art).toEqual({
      grid: path.join(mediaRoot, 'snes', 'steam', 'grid', 'sm.png'),
      hero: path.join(mediaRoot, 'snes', 'steam', 'hero', 'sm.jpg'),
      logo: path.join(mediaRoot, 'snes', 'steam', 'logo', 'sm.png'),
    });
    expect(await fs.readFile(art.hero!, 'utf8')).toBe('b.jpg');
  });

  it('asks only for the kinds still missing on a second run', async () => {
    await run(fakeSteamGridDb().fetchImpl, 'good-key');
    const second = fakeSteamGridDb();

    await run(second.fetchImpl, 'good-key');

    const artRequests = second.requests.filter((url) => url.includes('/game/7'));
    expect(artRequests.map((url) => url.split('/game/')[0].split('/').at(-1))).toEqual([
      'grids',
      'icons',
    ]);
  });

  it('stops after SteamGridDB rejects the key, and reports it', async () => {
    const { fetchImpl, requests } = fakeSteamGridDb();
    const roms = Array.from({ length: 10 }, (_, i) => ({
      ...rom,
      id: String(i),
      filename: `${i}.sfc`,
    }));

    const status = await downloadLibraryMedia(
      roms,
      { mediaRoot, cacheDir: path.join(mediaRoot, 'cache') },
      () => {},
      { fetchImpl, steam: createSteamGridDbClient('bad-key', fetchImpl) }
    );

    expect(status.steam).toEqual({ found: 0, error: expect.stringContaining('API key') });
    expect(requests.filter((url) => url.includes('/game/'))).toEqual([]);
    expect(requests.filter((url) => url.includes('/search/')).length).toBeLessThan(roms.length);
  });

  it('searches by title without region or dump tags', () => {
    expect(searchTerm({ displayName: 'Super Metroid (USA) [!]' })).toBe('Super Metroid');
  });
});
