import type { SystemCode } from '@/types/system';

/**
 * ES-DE's folder name for each system, as in its es_systems.xml. The library stores media
 * under these names so a device profile can copy `media/<folder>/` into ES-DE's
 * `downloaded_media/<folder>/` unchanged. DSi games run in ES-DE's nds system.
 */
export const ESDE_SYSTEM_FOLDERS: Record<SystemCode, string> = {
  nes: 'nes',
  snes: 'snes',
  vb: 'virtualboy',
  n64: 'n64',
  gc: 'gc',
  wii: 'wii',
  wiiu: 'wiiu',
  switch: 'switch',
  gb: 'gb',
  gbc: 'gbc',
  gba: 'gba',
  nds: 'nds',
  ndsi: 'nds',
  n3ds: 'n3ds',
  ngp: 'ngpc',
  genesis: 'genesis',
  sms: 'mastersystem',
  gg: 'gamegear',
  psx: 'psx',
  ps2: 'ps2',
  psp: 'psp',
  lynx: 'atarilynx',
  atari2600: 'atari2600',
  pce: 'pcengine',
  msx: 'msx',
  ws: 'wonderswancolor',
  arcade: 'arcade',
};
