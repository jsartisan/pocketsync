import { describe, expect, it } from 'vitest';

import { parseBinaryVdf, serializeBinaryVdf } from './binaryVdf';
import { POCKETSYNC_TAG, mergeShortcuts, shortcutAppId } from './shortcuts';
import { planSteamShortcuts } from './steamPlan';

const userShortcut = {
  appid: -123456789,
  AppName: 'Firefox',
  Exe: '"/usr/bin/firefox"',
  tags: { '0': 'Browsers' },
};
const game = {
  appName: 'Super Metroid',
  exe: '"flatpak"',
  startDir: '"/home/deck"',
  launchOptions: 'run org.libretro.RetroArch -L "core.so" "rom.sfc"',
};

describe('binary VDF', () => {
  it('round-trips nested maps, strings and negative ints', () => {
    const data = { shortcuts: { '0': userShortcut } };
    expect(parseBinaryVdf(serializeBinaryVdf(data))).toEqual(data);
  });
});

describe('shortcutAppId', () => {
  it('is an unsigned 32-bit id with the top bit set, stored as the same signed bits', () => {
    const id = shortcutAppId(game);
    expect(id).toBeGreaterThanOrEqual(0x80000000);
    expect(id).toBeLessThanOrEqual(0xffffffff);
    const stored = parseBinaryVdf(mergeShortcuts(null, [game])).shortcuts as Record<
      string,
      { appid: number }
    >;
    expect(stored['0'].appid >>> 0).toBe(id);
  });
});

describe('mergeShortcuts', () => {
  it('keeps the user’s own shortcuts and replaces Pocketsync’s on a rerun', () => {
    const current = serializeBinaryVdf({ shortcuts: { '0': userShortcut } });
    const once = mergeShortcuts(current, [game, { ...game, appName: 'Zelda' }]);
    const twice = mergeShortcuts(once, [game]);

    const entries = Object.values(
      parseBinaryVdf(twice).shortcuts as Record<string, Record<string, unknown>>
    );
    expect(entries.map((entry) => entry.AppName)).toEqual(['Firefox', 'Super Metroid']);
    expect(entries[1].tags).toEqual({ '0': POCKETSYNC_TAG });
    expect(mergeShortcuts(twice, [game]).equals(twice)).toBe(true);
  });
});

describe('planSteamShortcuts', () => {
  it('launches RetroArch with the system core and copies art under the shortcut id', () => {
    const steps = planSteamShortcuts({
      homeDir: '/home/deck',
      steamConfigDirs: ['/home/deck/.local/share/Steam/userdata/42/config'],
      games: [
        {
          appName: 'Super Metroid',
          system: 'snes',
          romPath: '/home/deck/Emulation/roms/snes/Super Metroid.sfc',
          art: { grid: '/lib/media/snes/steam/grid/Super Metroid.jpg' },
        },
        { appName: 'Unplayable', system: 'switch', romPath: '/x.nsp', art: {} },
      ],
    });

    const edit = steps.find((step) => step.kind === 'edit-bytes');
    if (edit?.kind !== 'edit-bytes') throw new Error('expected a shortcuts.vdf edit');
    const [entry] = Object.values(
      parseBinaryVdf(edit.apply(null)).shortcuts as Record<string, Record<string, string>>
    );
    expect(entry.LaunchOptions).toBe(
      'run org.libretro.RetroArch -L "/home/deck/.var/app/org.libretro.RetroArch/config/retroarch/cores/snes9x_libretro.so" "/home/deck/Emulation/roms/snes/Super Metroid.sfc"'
    );
    expect(edit.label).toBe('Add 1 game to Steam account 42');

    const copy = steps.find((step) => step.kind === 'copy');
    if (copy?.kind !== 'copy') throw new Error('expected an art copy');
    const id = shortcutAppId({ exe: '"flatpak"', appName: 'Super Metroid' });
    expect(copy.files).toEqual([
      {
        from: '/lib/media/snes/steam/grid/Super Metroid.jpg',
        to: `/home/deck/.local/share/Steam/userdata/42/config/grid/${id}p.jpg`,
      },
    ]);
  });
});
