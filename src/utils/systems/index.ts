import path from 'node:path';
import { SYSTEM_REGISTRY } from './systemRegistry';
import { SYSTEM_CODES, type SystemType, type SystemCode, type SystemInfo } from '@/types/system';

interface RASystemMapping {
  consoleId: number; // RetroAchievements console ID
  code: SystemCode; // Internal system code
}

const systems = Object.values(SYSTEM_REGISTRY);

export const RA_SYSTEMS: RASystemMapping[] = systems.flatMap((system) =>
  system.raConsoleId ? [{ consoleId: system.raConsoleId, code: system.code }] : []
);

// Mapping of RetroArch Console IDs to internal system codes
const RA_SYSTEM_MAPPING = Object.fromEntries(RA_SYSTEMS.map((s) => [s.consoleId, s.code]));
const RA_CONSOLE_MAPPING = Object.fromEntries(RA_SYSTEMS.map((s) => [s.code, s.consoleId]));

export function isSystemCode(code: SystemCode): code is SystemCode {
  return SYSTEM_CODES.includes(code);
}

export function getSystemByExtension(extension: string): SystemInfo[] {
  const ext = extension.toLowerCase();

  return systems.filter((system) => system.extensions.includes(ext));
}

export function getConsoleIdForSystem(code: SystemCode): number | null {
  return RA_CONSOLE_MAPPING[code] || null;
}

export function getSystemInfo(code: SystemCode): SystemInfo {
  const system = SYSTEM_REGISTRY[code];
  if (!system) {
    throw new Error(`Unknown system code: ${code}`);
  }
  return system;
}

export function getAllSupportedExtensions(): string[] {
  return [...new Set(systems.flatMap((system) => system.extensions))].sort();
}

export function getSystemsByType(type: SystemType): SystemInfo[] {
  return systems.filter((system) => system.type === type);
}

/**
 * The system a folder stands for, matched against each system's aliases (case insensitive).
 */
export function getSystemForFolder(folderName: string): SystemCode | null {
  const name = folderName.toLowerCase();
  const matchedSystem = systems.find((system) => system.aliases?.includes(name));

  return matchedSystem ? matchedSystem.code : null;
}

/**
 * Picks the system for a ROM file. The nearest enclosing system folder wins when that system
 * accepts the extension, otherwise the extension decides on its own when only one system uses it.
 */
export function classifyRomFile(
  romFilename: string,
  folderSystem: SystemCode | null
): SystemCode | null {
  const matches = getSystemByExtension(path.extname(romFilename));

  if (folderSystem && matches.some((system) => system.code === folderSystem)) return folderSystem;
  if (matches.length === 1) return matches[0].code;

  return null;
}

export function determineSystemFromRAConsoleId(consoleId: number): SystemCode | null {
  return RA_SYSTEM_MAPPING[consoleId] || null;
}

/**
 * Returns the human display name for a system code.
 */
export function getSystemDisplayName(code: SystemCode): string {
  return SYSTEM_REGISTRY[code]?.displayName || code;
}

/**
 * Returns the preferred badge abbreviation for a system code.
 */
export function getSystemAbbreviation(code: SystemCode): string {
  switch (code) {
    case 'genesis':
      return 'GEN';
    case 'atari2600':
      return '2600';
    case 'arcade':
      return 'ARC';
    case 'ndsi':
      return 'DSi';
    case 'n3ds':
      return '3DS';
    case 'switch':
      return 'NSW';
    case 'wiiu':
      return 'WiiU';
    case 'psx':
      return 'PS1';
    default:
      return code.toUpperCase();
  }
}

export type SwitchContentKind = 'base' | 'update' | 'dlc';

const SWITCH_TITLE_ID = /0100[0-9a-f]{12}/i;

/**
 * Tells a Switch base game from its update and DLC packages by the title ID in the filename.
 * Updates end in `800` and DLC in anything other than `000`. Files without a title ID count
 * as base games.
 */
export function getSwitchContentKind(filename: string): SwitchContentKind {
  const titleId = filename.match(SWITCH_TITLE_ID)?.[0];
  if (!titleId) return 'base';

  const suffix = titleId.slice(-3);
  if (suffix === '000') return 'base';
  if (suffix === '800') return 'update';
  return 'dlc';
}
