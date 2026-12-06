import type { EmulatorDef, EmulatorId } from './types';

const BUILDBOT = 'https://buildbot.libretro.com/nightly/apple/osx';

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
        appPath: '/Applications/RetroArch.app',
        binary: 'Contents/MacOS/RetroArch',
        coresDir: '~/Library/Application Support/RetroArch/cores',
        coreDownload: {
          arm64: `${BUILDBOT}/arm64/latest/{core}_libretro.dylib.zip`,
          x64: `${BUILDBOT}/x86_64/latest/{core}_libretro.dylib.zip`,
        },
      },
    },
  },
};
