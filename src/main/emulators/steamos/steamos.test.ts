import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron-log/main', () => ({
  default: { scope: () => ({ info: vi.fn(), error: vi.fn() }) },
}));

import { runDeckSetup, type SetupHost } from '../steamos';
import { mergeEsdeSettings, mergeRetroArchConfig } from './configFiles';
import { esdeSteamDeckPackage, planDeckSetup } from './plan';

const appImage = Buffer.from('es-de appimage');
const esde = {
  url: 'https://example.test/ES-DE.AppImage',
  md5: createHash('md5').update(appImage).digest('hex'),
};
const input = {
  homeDir: '/home/deck',
  root: '/run/media/deck/SD',
  esde,
  systems: ['snes', 'gba', 'gb', 'gbc'] as const,
};

/** An in-memory Deck: files, the commands it ran, and downloads served from a table. */
function fakeDeck(downloads: Record<string, Buffer>) {
  const files = new Map<string, Buffer>();
  const commands: string[] = [];
  const host: SetupHost = {
    exec: async (command, args) => void commands.push([command, ...args].join(' ')),
    readFile: async (file) => files.get(file) ?? null,
    writeFile: async (file, data) => void files.set(file, Buffer.from(data)),
    download: async (url) => {
      if (!downloads[url]) throw new Error(`HTTP 404: ${url}`);
      return downloads[url];
    },
    unzip: async (zip, dir) => void files.set(`${dir}/${zip.toString()}`, zip),
  };
  return { host, files, commands };
}

const coreUrl = (core: string) =>
  `https://buildbot.libretro.com/nightly/linux/x86_64/latest/${core}_libretro.so.zip`;
const coresDir = '/home/deck/.var/app/org.libretro.RetroArch/config/retroarch/cores';

describe('mergeRetroArchConfig', () => {
  it('replaces matching keys, keeps other lines, and appends missing keys', () => {
    const current = 'video_fullscreen = "true"\nsystem_directory = "/old"\n';
    expect(
      mergeRetroArchConfig(current, { system_directory: '/bios', savefile_directory: '/saves' })
    ).toBe(
      'video_fullscreen = "true"\nsystem_directory = "/bios"\nsavefile_directory = "/saves"\n'
    );
  });

  it('changes nothing on a second run', () => {
    const once = mergeRetroArchConfig(null, { system_directory: '/bios' });
    expect(mergeRetroArchConfig(once, { system_directory: '/bios' })).toBe(once);
  });
});

describe('mergeEsdeSettings', () => {
  it('sets ROMDirectory in place and escapes XML', () => {
    const current =
      '<?xml version="1.0"?>\n<bool name="ShowHelpPrompts" value="true" />\n<string name="ROMDirectory" value="~/ROMs" />\n';
    const merged = mergeEsdeSettings(current, { ROMDirectory: '/media/R&D "games"/roms' });
    expect(merged).toBe(
      '<?xml version="1.0"?>\n<bool name="ShowHelpPrompts" value="true" />\n<string name="ROMDirectory" value="/media/R&amp;D &quot;games&quot;/roms" />\n'
    );
  });
});

describe('planDeckSetup', () => {
  it('fetches one core per emulator core the library needs', () => {
    const cores = planDeckSetup({ ...input, systems: [...input.systems] })
      .filter((step) => step.kind === 'download-zip')
      .map((step) => step.label);
    expect(cores).toEqual([
      'Download the gambatte core',
      'Download the mgba core',
      'Download the snes9x core',
    ]);
  });
});

describe('esdeSteamDeckPackage', () => {
  it('picks the Steam Deck AppImage from the release info', () => {
    const release = {
      stable: {
        packages: [
          { name: 'LinuxAppImage', url: 'a', md5: '1' },
          { name: 'LinuxSteamDeckAppImage', url: 'b', md5: '2' },
        ],
      },
    };
    expect(esdeSteamDeckPackage(release)).toEqual({ url: 'b', md5: '2' });
  });
});

describe('runDeckSetup', () => {
  const downloads = {
    [esde.url]: appImage,
    [coreUrl('gambatte')]: Buffer.from('gambatte_libretro.so'),
    [coreUrl('mgba')]: Buffer.from('mgba_libretro.so'),
    [coreUrl('snes9x')]: Buffer.from('snes9x_libretro.so'),
  };

  it('installs RetroArch, cores and ES-DE, and points both at the Deck folders', async () => {
    const deck = fakeDeck(downloads);
    const results = await runDeckSetup(
      planDeckSetup({ ...input, systems: [...input.systems] }),
      deck.host
    );

    expect(results.every((result) => result.status === 'done')).toBe(true);
    expect(deck.commands).toContain(
      'flatpak install --user --noninteractive --or-update flathub org.libretro.RetroArch'
    );
    expect(deck.files.has(`${coresDir}/snes9x_libretro.so`)).toBe(true);
    expect(deck.files.get('/home/deck/Applications/ES-DE.AppImage')).toEqual(appImage);
    expect(
      String(
        deck.files.get('/home/deck/.var/app/org.libretro.RetroArch/config/retroarch/retroarch.cfg')
      )
    ).toContain('system_directory = "/run/media/deck/SD/Emulation/bios"');
    expect(String(deck.files.get('/home/deck/ES-DE/settings/es_settings.xml'))).toContain(
      '<string name="ROMDirectory" value="/run/media/deck/SD/Emulation/roms" />'
    );
  });

  it('skips finished downloads and edits when run again', async () => {
    const deck = fakeDeck(downloads);
    const steps = planDeckSetup({ ...input, systems: [...input.systems] });
    await runDeckSetup(steps, deck.host);
    const again = await runDeckSetup(steps, deck.host);

    expect(
      again.filter((result) => result.status !== 'skipped').map((result) => result.label)
    ).toEqual(['Add the Flathub app store', 'Install RetroArch']);
  });

  it('keeps going after one step fails, and reports it', async () => {
    const { [coreUrl('mgba')]: _missing, ...rest } = downloads;
    const deck = fakeDeck(rest);
    const results = await runDeckSetup(
      planDeckSetup({ ...input, systems: [...input.systems] }),
      deck.host
    );

    expect(results.find((result) => result.status === 'failed')).toMatchObject({
      label: 'Download the mgba core',
      detail: expect.stringContaining('404'),
    });
    expect(deck.files.has('/home/deck/ES-DE/settings/es_settings.xml')).toBe(true);
  });

  it('refuses an ES-DE download whose checksum is wrong', async () => {
    const deck = fakeDeck({ ...downloads, [esde.url]: Buffer.from('tampered') });
    const results = await runDeckSetup(planDeckSetup({ ...input, systems: [] }), deck.host);

    expect(results.find((result) => result.label === 'Install ES-DE')?.status).toBe('failed');
    expect(deck.files.has('/home/deck/Applications/ES-DE.AppImage')).toBe(false);
  });
});
