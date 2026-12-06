import path from 'node:path';

import type { SystemCode } from '@/types/system';
import type { EmulatorId } from './types';

/** Where everything lives inside the library's Emulation folder. */
export interface LibraryPaths {
  roms(system: SystemCode): string;
  bios: string;
  saves(emulator: EmulatorId, system: SystemCode): string;
  states(emulator: EmulatorId, system: SystemCode): string;
}

/** `libraryRoot` is the Emulation folder, the `libraryPath` setting. */
export function libraryLayout(libraryRoot: string): LibraryPaths {
  return {
    roms: (system) => path.join(libraryRoot, 'roms', system),
    bios: path.join(libraryRoot, 'bios'),
    saves: (emulator, system) => path.join(libraryRoot, 'saves', emulator, system),
    states: (emulator, system) => path.join(libraryRoot, 'states', emulator, system),
  };
}
