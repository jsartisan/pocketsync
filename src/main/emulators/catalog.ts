import type { EmulatorDef, EmulatorId } from './types';

const BUILDBOT = 'https://buildbot.libretro.com/nightly/apple/osx';
// The latest stable release on 2026-12-06. A newer one lives at https://buildbot.libretro.com/stable/.
const RETROARCH_FLATPAK = 'org.libretro.RetroArch';
const RETROARCH_STABLE = 'https://buildbot.libretro.com/stable/1.22.2';

export const EMULATORS: Record<EmulatorId, EmulatorDef> = {
  retroarch: {
    id: 'retroarch',
    name: 'RetroArch',
    systems: {
      nes: { core: 'mesen' },
      snes: { core: 'snes9x' },
      vb: { core: 'mednafen_vb' },
      n64: { core: 'mupen64plus_next' },
      gc: { core: 'dolphin' },
      wii: { core: 'dolphin' },
      gb: { core: 'gambatte' },
      gbc: { core: 'gambatte' },
      gba: { core: 'mgba' },
      nds: { core: 'melonds' },
      ndsi: { core: 'melonds' },
      n3ds: { core: 'azahar' },
      ngp: { core: 'mednafen_ngp' },
      genesis: { core: 'genesis_plus_gx' },
      sms: { core: 'genesis_plus_gx' },
      gg: { core: 'genesis_plus_gx' },
      psx: { core: 'pcsx_rearmed' },
      psp: { core: 'ppsspp' },
      lynx: { core: 'handy' },
      atari2600: { core: 'stella' },
      pce: { core: 'mednafen_pce_fast' },
      msx: { core: 'bluemsx' },
      ws: { core: 'mednafen_wswan' },
      arcade: { core: 'fbneo' },
    },
    hosts: {
      macos: {
        appPaths: ['/Applications/RetroArch.app', '~/Applications/RetroArch.app'],
        binary: 'Contents/MacOS/RetroArch',
        coresDir: '~/Library/Application Support/RetroArch/cores',
        coreDownload: {
          arm64: `${BUILDBOT}/arm64/latest/{core}_libretro.dylib.zip`,
          x64: `${BUILDBOT}/x86_64/latest/{core}_libretro.dylib.zip`,
        },
        install: {
          kind: 'dmg',
          url: `${RETROARCH_STABLE}/apple/osx/universal/RetroArch_Metal.dmg`,
        },
      },
      steamos: {
        install: { kind: 'flatpak', appId: RETROARCH_FLATPAK, scope: 'user' },
        coresDir: `~/.var/app/${RETROARCH_FLATPAK}/config/retroarch/cores`,
        coreDownload:
          'https://buildbot.libretro.com/nightly/linux/x86_64/latest/{core}_libretro.so.zip',
      },
    },
  },
};
