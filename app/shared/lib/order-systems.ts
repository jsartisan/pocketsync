import type { SystemCode } from '@/types/system';

// prettier-ignore
export const SYSTEM_SORT_ORDER: SystemCode[] = [
  'nes', 'snes', 'gb', 'gbc', 'gba', 'n64', 'nds', 'vb',  // Nintendo
  'gc', 'wii', 'wiiu', 'n3ds', 'switch',                  // Nintendo
  'genesis', 'sms', 'gg',                                 // Sega
  'psx', 'ps2', 'psp',                                    // Sony
  'arcade',                                               // Arcade
  'atari2600', 'lynx',                                    // Atari
  'pce',                                                  // NEC
  'ngp',                                                  // SNK
];

/**
 * The systems the library holds, in the user's saved order, then the default
 * order, then any system neither list names.
 */
export function orderSystems(
  systemCounts: Partial<Record<SystemCode, number>>,
  customOrder: SystemCode[] | undefined
): [SystemCode, number][] {
  const sortOrder = customOrder
    ? [...customOrder, ...SYSTEM_SORT_ORDER.filter((code) => !customOrder.includes(code))]
    : SYSTEM_SORT_ORDER;
  const ordered: [SystemCode, number][] = [];
  for (const code of sortOrder) {
    const count = systemCounts[code];
    if (count === undefined) continue;
    ordered.push([code, count]);
  }
  for (const [code, count] of Object.entries(systemCounts) as [SystemCode, number][]) {
    if (sortOrder.includes(code)) continue;
    ordered.push([code, count]);
  }
  return ordered;
}
