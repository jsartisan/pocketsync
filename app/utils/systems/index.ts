import { SYSTEM_REGISTRY } from './systemRegistry';
import type { SystemCode } from '@/types/system';

interface RASystemMapping {
  consoleId: number; // RetroAchievements console ID
  code: SystemCode; // Internal system code
}

const systems = Object.values(SYSTEM_REGISTRY);

export const RA_SYSTEMS: RASystemMapping[] = systems.flatMap((system) =>
  system.raConsoleId ? [{ consoleId: system.raConsoleId, code: system.code }] : []
);

export function getAllSupportedExtensions(): string[] {
  return [...new Set(systems.flatMap((system) => system.extensions))].sort();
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
