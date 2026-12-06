import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron-log/main', () => ({
  default: { scope: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) },
}));

import { downloadLibraryMedia, listCovers } from './mediaLibrary';
import type { Rom } from '@/types/rom';

const SNES_TREE =
  'https://api.github.com/repos/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/git/trees/';
const RAW =
  'https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/master/';

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const png = (label: string) => new Response(Buffer.from(label), { status: 200 });

function fakeGitHub(files: Record<string, string>, boxarts: string[]) {
  const calls: string[] = [];
  const fetchImpl = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    if (url === `${SNES_TREE}master`)
      return json({ tree: [{ path: 'Named_Boxarts', sha: 'abc' }] });
    if (url === `${SNES_TREE}abc`)
      return json({ tree: boxarts.map((n) => ({ path: `${n}.png` })) });
    const body = files[decodeURIComponent(url.replace(RAW, ''))];
    return body ? png(body) : new Response(null, { status: 404 });
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, calls };
}

const rom = (id: string, filename: string, displayName: string) =>
  ({ id, system: 'snes', filename, romFilename: filename, displayName, region: 'USA' }) as Rom;

let dir: string;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pocketsync-media-'));
});
afterEach(() => fs.rm(dir, { recursive: true, force: true }));

describe('downloadLibraryMedia', () => {
  const dirs = () => ({ mediaRoot: path.join(dir, 'media'), cacheDir: path.join(dir, 'cache') });

  it('saves each image under media/<es-de system>/<kind>/ named after the ROM file', async () => {
    const { fetchImpl } = fakeGitHub(
      {
        'Named_Boxarts/Super Mario World (USA).png': 'box',
        'Named_Snaps/Super Mario World (USA).png': 'snap',
        'Named_Titles/Super Mario World (USA).png': 'title',
      },
      ['Super Mario World (USA)']
    );
    const roms = [rom('1', 'smw.zip', 'Super Mario World'), rom('2', 'homebrew.sfc', 'Homebrew')];

    const result = await downloadLibraryMedia(roms, dirs(), () => {}, { fetchImpl });

    expect(result).toMatchObject({ total: 2, processed: 2, found: 1, missing: ['2'] });
    const snes = path.join(dir, 'media', 'snes');
    expect(await fs.readFile(path.join(snes, 'covers', 'smw.png'), 'utf8')).toBe('box');
    expect(await fs.readFile(path.join(snes, 'screenshots', 'smw.png'), 'utf8')).toBe('snap');
    expect(await fs.readFile(path.join(snes, 'titlescreens', 'smw.png'), 'utf8')).toBe('title');
    expect(Object.keys(await listCovers(roms, path.join(dir, 'media')))).toEqual(['1']);
  });

  it('fetches nothing for a game that already has a cover, and reuses the cached index', async () => {
    const files = { 'Named_Boxarts/Super Mario World (USA).png': 'box' };
    const roms = [rom('1', 'smw.zip', 'Super Mario World')];
    await downloadLibraryMedia(roms, dirs(), () => {}, {
      fetchImpl: fakeGitHub(files, ['Super Mario World (USA)']).fetchImpl,
    });

    const second = fakeGitHub(files, ['Super Mario World (USA)']);
    const result = await downloadLibraryMedia(roms, dirs(), () => {}, {
      fetchImpl: second.fetchImpl,
    });

    expect(result.found).toBe(1);
    expect(second.calls).toEqual([]);
  });

  it('falls back to exact names when GitHub refuses the listing', async () => {
    const { fetchImpl } = fakeGitHub({ 'Named_Boxarts/Super Mario World (USA).png': 'box' }, []);
    const limited = vi.fn(async (input: string | URL | Request) =>
      String(input).startsWith(SNES_TREE) ? new Response(null, { status: 403 }) : fetchImpl(input)
    ) as unknown as typeof fetch;

    const result = await downloadLibraryMedia(
      [rom('1', 'Super Mario World (USA).sfc', 'Super Mario World')],
      dirs(),
      () => {},
      { fetchImpl: limited }
    );

    expect(result.found).toBe(1);
  });
});
