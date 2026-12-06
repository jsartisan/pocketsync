import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { SYSTEM_CODES } from '@/types/system';
import { EMULATORS } from './catalog';
import { libraryLayout } from './libraryLayout';
import { buildLaunchCommand, launchErrorMessage, serializeRetroArchConfig } from './launch';

const layout = libraryLayout('/Volumes/SSD/Emulation');
const paths = {
  homeDir: '/Users/pawan',
  arch: 'arm64' as const,
  appPath: '/Applications/RetroArch.app' as string | null,
  appendConfigFile: '/Users/pawan/Library/Application Support/Pocketsync/emulators/retroarch.cfg',
};

describe('libraryLayout', () => {
  it('places roms, bios, saves and states under the Emulation folder', () => {
    expect(layout.roms('snes')).toBe('/Volumes/SSD/Emulation/roms/snes');
    expect(layout.bios).toBe('/Volumes/SSD/Emulation/bios');
    expect(layout.saves('retroarch', 'gba')).toBe('/Volumes/SSD/Emulation/saves/retroarch/gba');
    expect(layout.states('retroarch', 'gba')).toBe('/Volumes/SSD/Emulation/states/retroarch/gba');
  });
});

describe('buildLaunchCommand', () => {
  it('launches a SNES ROM in RetroArch with snes9x and library save folders', () => {
    const rom = {
      system: 'snes' as const,
      filePath: '/Volumes/SSD/Emulation/roms/snes/Super Metroid.sfc',
    };
    const plan = buildLaunchCommand('macos', 'retroarch', rom, layout, paths);
    if (!plan.ok) throw new Error(`expected a launch plan, got ${plan.error.kind}`);

    const coreFile =
      '/Users/pawan/Library/Application Support/RetroArch/cores/snes9x_libretro.dylib';
    expect(plan.launch.command).toBe('/Applications/RetroArch.app/Contents/MacOS/RetroArch');
    expect(plan.launch.args).toEqual([
      '-L',
      coreFile,
      '--appendconfig',
      paths.appendConfigFile,
      rom.filePath,
    ]);
    expect(plan.launch.appendConfig).toEqual({
      system_directory: '/Volumes/SSD/Emulation/bios',
      savefile_directory: '/Volumes/SSD/Emulation/saves/retroarch/snes',
      savestate_directory: '/Volumes/SSD/Emulation/states/retroarch/snes',
      sort_savefiles_enable: 'false',
      sort_savestates_enable: 'false',
    });
    expect(plan.launch.core).toEqual({
      file: coreFile,
      downloadUrl:
        'https://buildbot.libretro.com/nightly/apple/osx/arm64/latest/snes9x_libretro.dylib.zip',
    });
  });

  it('runs RetroArch from wherever it is installed', () => {
    const rom = { system: 'gba' as const, filePath: '/roms/a.gba' };
    const appPath = '/Users/pawan/Applications/RetroArch.app';
    const plan = buildLaunchCommand('macos', 'retroarch', rom, layout, { ...paths, appPath });
    expect(plan.ok && plan.launch.command).toBe(`${appPath}/Contents/MacOS/RetroArch`);
  });

  it('returns a typed error when RetroArch is not installed', () => {
    const rom = { system: 'gba' as const, filePath: '/roms/a.gba' };
    const plan = buildLaunchCommand('macos', 'retroarch', rom, layout, { ...paths, appPath: null });
    expect(plan).toEqual({
      ok: false,
      error: { kind: 'emulator-not-installed', emulator: 'retroarch' },
    });
    if (plan.ok) return;
    expect(launchErrorMessage(plan.error)).toBe("RetroArch isn't installed.");
  });

  it('downloads the x86_64 build of the core on Intel Macs', () => {
    const rom = { system: 'gba' as const, filePath: '/roms/a.gba' };
    const plan = buildLaunchCommand('macos', 'retroarch', rom, layout, { ...paths, arch: 'x64' });
    expect(plan.ok && plan.launch.core.downloadUrl).toBe(
      'https://buildbot.libretro.com/nightly/apple/osx/x86_64/latest/mgba_libretro.dylib.zip'
    );
  });

  it('returns a typed error for a system RetroArch has no core for', () => {
    const plan = buildLaunchCommand(
      'macos',
      'retroarch',
      { system: 'ps2', filePath: '/roms/a.iso' },
      layout,
      paths
    );
    expect(plan).toEqual({ ok: false, error: { kind: 'unsupported-system', system: 'ps2' } });
    if (plan.ok) return;
    expect(launchErrorMessage(plan.error)).toBe('No emulator for PS2 yet.');
  });
});

describe('catalog', () => {
  it('names a core for every system RetroArch lists', () => {
    const systems = Object.entries(EMULATORS.retroarch.systems);
    expect(systems.length).toBeGreaterThan(0);
    for (const [system, { core }] of systems) {
      expect(SYSTEM_CODES, system).toContain(system);
      expect(core, system).toMatch(/^[a-z0-9_]+$/);
    }
  });
});

describe('serializeRetroArchConfig', () => {
  it('writes one quoted key per line', () => {
    expect(serializeRetroArchConfig({ system_directory: path.join('/a', 'b') })).toBe(
      'system_directory = "/a/b"\n'
    );
  });
});
