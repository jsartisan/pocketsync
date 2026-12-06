import { describe, expect, it } from 'vitest';

import { EMULATORS } from './catalog';
import { installErrorMessage, planInstall } from './install';
import type { EmulatorDef } from './types';

describe('planInstall', () => {
  it('installs RetroArch on macOS from the official stable DMG, /Applications first', () => {
    const plan = planInstall('macos', EMULATORS.retroarch, '/Users/pawan');
    expect(plan).toEqual({
      ok: true,
      install: {
        kind: 'dmg',
        url: 'https://buildbot.libretro.com/stable/1.22.2/apple/osx/universal/RetroArch_Metal.dmg',
        bundleName: 'RetroArch.app',
        destinations: ['/Applications/RetroArch.app', '/Users/pawan/Applications/RetroArch.app'],
      },
    });
  });

  it('returns a typed error when the catalog has no install source for the host', () => {
    const retroarch = EMULATORS.retroarch;
    const macos = retroarch.hosts.macos;
    if (!macos) throw new Error('expected a macOS host spec');
    const withoutInstall: EmulatorDef = {
      ...retroarch,
      hosts: { macos: { ...macos, install: undefined } },
    };

    const plan = planInstall('macos', withoutInstall, '/Users/pawan');
    expect(plan).toEqual({
      ok: false,
      error: { kind: 'no-install-source', host: 'macos', emulator: 'retroarch' },
    });
    if (plan.ok) return;
    expect(installErrorMessage(plan.error, withoutInstall)).toBe(
      "Pocketsync can't install RetroArch on this computer. Get it from its website."
    );
  });

  it('returns a typed error when the emulator does not run on the host', () => {
    const plan = planInstall('macos', { ...EMULATORS.retroarch, hosts: {} }, '/Users/pawan');
    expect(plan).toEqual({
      ok: false,
      error: { kind: 'unsupported-host', host: 'macos', emulator: 'retroarch' },
    });
  });
});
