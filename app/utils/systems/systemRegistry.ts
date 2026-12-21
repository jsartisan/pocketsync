import systems from './systems.json';

import type { SystemCode, SystemInfo } from '@/types/system';

export type RegistryEntry = SystemInfo & { raConsoleId?: number };

/**
 * Systems Pokketsync supports. The data lives in `systems.json`, which the Rust backend reads
 * too, so both shells classify ROMs the same way.
 */
export const SYSTEM_REGISTRY = systems as Partial<Record<SystemCode, RegistryEntry>>;
