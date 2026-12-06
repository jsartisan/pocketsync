import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

vi.mock('electron', () => ({
  app: { getPath: () => os.tmpdir() },
  BrowserWindow: { getAllWindows: () => [] },
}));
vi.mock('electron-log/main', () => ({
  default: { scope: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) },
}));
vi.mock('@main/utils/zip.utils', () => ({ get7zBinaryPath: () => '7z' }));
vi.mock('./romImport', () => ({ processRomFile: vi.fn() }));

import { processRomDirectory } from './romScan';
import { processRomFile } from './romImport';

const BINARY = Buffer.from([0x00, 0x01, 0x02, 0xff, 0x10, 0x00]);
const THREE_GIB = 3 * 1024 * 1024 * 1024;

let root: string;
let imports: Parameters<typeof processRomFile>[];

async function writeFixture(relativePath: string, contents: Buffer | string) {
  const fullPath = path.join(root, relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, contents);
}

function importedAs() {
  return Object.fromEntries(
    imports.map(([romFile, system]) => [path.relative(root, romFile.sourcePath), system])
  );
}

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'rom-scan-'));

  await writeFixture(
    'roms/switch/Some Game (Base Game)/Some Game [0100000000010000][v0].nsp',
    BINARY
  );
  await writeFixture(
    'roms/switch/Some Game (Base Game)/Some Game [0100000000010800][v65536].nsp',
    BINARY
  );
  await writeFixture(
    'roms/switch/Some Game (Base Game)/Some Game [DLC] [0100000000011001][v0].nsp',
    BINARY
  );
  await writeFixture('roms/switch/Some Game (Base Game)/._Some Game.nsp', BINARY);
  await writeFixture('roms/switch/Some Game (Base Game)/readme.txt', 'thanks');
  await writeFixture('roms/switch/Cached Title/data/0001.bin', BINARY);
  await writeFixture('roms/ps2/Some Game (USA)/Some Game (USA).iso', BINARY);
  await writeFixture('roms/gamecube/Some Game (USA)/Some Game (USA).nkit.iso', BINARY);
  await writeFixture('roms/wii/Some Game (USA).rvz', BINARY);
  await writeFixture('roms/n3ds/Some Game (Europe).3ds', BINARY);
  await writeFixture('roms/fbneo/someset.zip', BINARY);
  await writeFixture('roms/wiiu/roms/Some Game USA.wux', BINARY);
  await writeFixture('roms/wiiu/graphicPacks/SomePack/README.md', '# Some pack\n\nRead me.\n');
  await writeFixture('loose/Some Genesis Game.md', BINARY);

  const hugePath = path.join(root, 'roms/switch/Huge Game.xci');
  const huge = await fs.open(hugePath, 'w');
  await huge.truncate(THREE_GIB);
  await huge.close();

  await processRomDirectory(root);
  imports = [...vi.mocked(processRomFile).mock.calls];
});

afterAll(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

describe('processRomDirectory', () => {
  it('imports every game in an ES-DE style library under the right system', () => {
    expect(importedAs()).toEqual({
      'roms/switch/Some Game (Base Game)/Some Game [0100000000010000][v0].nsp': 'switch',
      'roms/switch/Huge Game.xci': 'switch',
      'roms/ps2/Some Game (USA)/Some Game (USA).iso': 'ps2',
      'roms/gamecube/Some Game (USA)/Some Game (USA).nkit.iso': 'gc',
      'roms/wii/Some Game (USA).rvz': 'wii',
      'roms/n3ds/Some Game (Europe).3ds': 'n3ds',
      'roms/wiiu/roms/Some Game USA.wux': 'wiiu',
      'roms/fbneo/someset.zip': 'arcade',
      'loose/Some Genesis Game.md': 'genesis',
    });
  });

  it('hashes multi-gigabyte files from disk instead of reading them into memory', () => {
    const huge = imports.find(([romFile]) => romFile.filename === 'Huge Game.xci');

    expect(huge?.[0].romBuffer).toBeUndefined();
  });
});
