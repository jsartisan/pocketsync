import type { Rom } from '@/types/rom';

/** A ROM counts as available when its file exists, or when it sits on a drive that is unplugged. */
export const isRomAvailable = (rom: Rom) => !!rom.filePathExists || !!rom.volumeDisconnected;
