import type { SystemCode } from '@/types/system';
import type { DeviceProfile, DeviceSystemProfile } from '../types';

// Folder names are ES-DE system names (es_systems.xml), the layout EmuDeck creates.
// A full Record so a new SystemCode fails the type check until it gets a folder here.
const systemMappings: Record<SystemCode, DeviceSystemProfile> = {
  nes: { folderName: 'nes', supportedFormats: ['.nes', '.fds', '.unf', '.unif', '.zip', '.7z'] },
  snes: {
    folderName: 'snes',
    supportedFormats: ['.sfc', '.smc', '.snes', '.bs', '.fig', '.swc', '.zip', '.7z'],
  },
  vb: { folderName: 'virtualboy', supportedFormats: ['.vb', '.vboy', '.zip', '.7z'] },
  n64: { folderName: 'n64', supportedFormats: ['.n64', '.v64', '.z64', '.ndd', '.zip', '.7z'] },
  gc: {
    folderName: 'gc',
    supportedFormats: ['.iso', '.rvz', '.gcm', '.gcz', '.ciso', '.wia', '.m3u'],
  },
  wii: { folderName: 'wii', supportedFormats: ['.wbfs', '.rvz', '.iso', '.wia', '.gcz', '.ciso'] },
  wiiu: { folderName: 'wiiu', supportedFormats: ['.wux', '.wud', '.wua', '.rpx'] },
  switch: { folderName: 'switch', supportedFormats: ['.nsp', '.xci'] },
  gb: { folderName: 'gb', supportedFormats: ['.gb', '.dmg', '.sgb', '.zip', '.7z'] },
  gbc: { folderName: 'gbc', supportedFormats: ['.gbc', '.gb', '.cgb', '.zip', '.7z'] },
  gba: { folderName: 'gba', supportedFormats: ['.gba', '.agb', '.zip', '.7z'] },
  nds: { folderName: 'nds', supportedFormats: ['.nds', '.dsi', '.ids', '.zip', '.7z'] },
  ndsi: { folderName: 'nds', supportedFormats: ['.nds', '.dsi', '.zip', '.7z'] },
  n3ds: { folderName: 'n3ds', supportedFormats: ['.3ds', '.cci', '.cxi', '.3dsx', '.zip', '.7z'] },
  ngp: { folderName: 'ngpc', supportedFormats: ['.ngp', '.ngc', '.ngpc', '.npc', '.zip', '.7z'] },
  genesis: {
    folderName: 'genesis',
    supportedFormats: ['.md', '.gen', '.smd', '.bin', '.32x', '.chd', '.cue', '.m3u', '.zip', '.7z'],
  },
  sms: { folderName: 'mastersystem', supportedFormats: ['.sms', '.sg', '.zip', '.7z'] },
  gg: { folderName: 'gamegear', supportedFormats: ['.gg', '.zip', '.7z'] },
  psx: {
    folderName: 'psx',
    supportedFormats: ['.chd', '.cue', '.bin', '.iso', '.img', '.pbp', '.m3u', '.ecm', '.zip', '.7z'],
  },
  ps2: {
    folderName: 'ps2',
    supportedFormats: ['.iso', '.chd', '.cso', '.zso', '.bin', '.m3u', '.gz'],
  },
  psp: { folderName: 'psp', supportedFormats: ['.iso', '.cso', '.chd', '.pbp', '.zip', '.7z'] },
  lynx: { folderName: 'atarilynx', supportedFormats: ['.lnx', '.lyx', '.o', '.zip', '.7z'] },
  atari2600: { folderName: 'atari2600', supportedFormats: ['.a26', '.bin', '.zip', '.7z'] },
  pce: {
    folderName: 'pcengine',
    supportedFormats: ['.pce', '.sgx', '.chd', '.cue', '.ccd', '.m3u', '.zip', '.7z'],
  },
  msx: {
    folderName: 'msx',
    supportedFormats: ['.rom', '.mx1', '.mx2', '.dsk', '.cas', '.m3u', '.zip', '.7z'],
  },
  ws: { folderName: 'wonderswancolor', supportedFormats: ['.ws', '.wsc', '.pc2', '.zip', '.7z'] },
  arcade: { folderName: 'arcade', supportedFormats: ['.zip', '.7z'] },
};

export const STEAM_DECK_PROFILE: DeviceProfile = {
  id: 'steamdeck',
  name: 'Steam Deck (ES-DE)',
  description:
    'Emulation/roms, Emulation/bios and ES-DE downloaded_media, the folders EmuDeck and ES-DE use on the SD card or internal storage.',
  romBasePath: '/Emulation/roms/',
  biosBasePath: '/Emulation/bios/',
  isBuiltIn: true,
  version: 1,
  createdAt: new Date('2026-12-06'),
  updatedAt: new Date('2026-12-06'),
  artworkConfig: {
    enabled: true,
    pathPattern: '/Emulation/tools/downloaded_media/{folderName}/covers/',
    supportedFormats: ['.png', '.jpg'],
    maxWidth: 1024,
    maxHeight: 1024,
  },
  systemMappings,
};
