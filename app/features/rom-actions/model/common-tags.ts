import type { Rom } from '@/types/rom';

/** Tags every given ROM carries. */
export function commonTags(roms: Rom[]): string[] {
  let intersection: Set<string> | null = null;
  for (const rom of roms) {
    const tags = rom.tags ?? [];
    intersection =
      intersection === null ? new Set(tags) : new Set(tags.filter((tag) => intersection!.has(tag)));
    if (intersection.size === 0) break;
  }
  return intersection ? [...intersection] : [];
}

/** Applies the tags added to and removed from the common set, keeping each ROM's other tags. */
export function retag(rom: Rom, oldCommon: string[], newCommon: string[]): string[] {
  const added = newCommon.filter((tag) => !oldCommon.includes(tag));
  const removed = oldCommon.filter((tag) => !newCommon.includes(tag));
  const kept = (rom.tags ?? []).filter((tag) => !removed.includes(tag));
  return [...new Set([...kept, ...added])];
}
