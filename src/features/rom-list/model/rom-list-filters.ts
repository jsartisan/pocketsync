import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';
import {
  anyOf,
  byAchievements,
  byAvailability,
  byQuery,
  byRegions,
  bySystems,
  combineFilters,
  type AchievementFilter,
  type AvailabilityFilter,
} from '@/utils/romFilters';

export type AchievementValue = NonNullable<AchievementFilter>;
export type AvailabilityValue = NonNullable<AvailabilityFilter>;

export type RomListFilters = {
  query: string;
  systems: SystemCode[];
  regions: string[];
  achievements: AchievementValue[];
  availability: AvailabilityValue[];
};

export const EMPTY_FILTERS: RomListFilters = {
  query: '',
  systems: [],
  regions: [],
  achievements: [],
  availability: [],
};

export const ACHIEVEMENT_OPTIONS: { id: AchievementValue; label: string }[] = [
  { id: 'has-achievements', label: 'Available' },
  { id: 'no-achievements', label: 'None' },
  { id: 'unverified', label: 'Not Supported' },
];

export const AVAILABILITY_OPTIONS: { id: AvailabilityValue; label: string }[] = [
  { id: 'available', label: 'Available' },
  { id: 'missing', label: 'Missing' },
  { id: 'disconnected', label: 'Disconnected' },
];

export function activeFilterCount(filters: RomListFilters) {
  let count = 0;
  if (filters.systems.length) count += 1;
  if (filters.regions.length) count += 1;
  if (filters.achievements.length) count += 1;
  if (filters.availability.length) count += 1;
  return count;
}

/** Sorts by name and applies every filter, summing the size of what is left. */
export function filterRoms(roms: Rom[], filters: RomListFilters) {
  const predicate = combineFilters(
    byQuery(filters.query.trim()),
    bySystems(filters.systems),
    byRegions(filters.regions),
    anyOf(filters.achievements, byAchievements),
    anyOf(filters.availability, byAvailability)
  );
  const sorted = [...roms].sort((a, b) => a.displayName.localeCompare(b.displayName));
  const matches: Rom[] = [];
  let size = 0;
  for (const rom of sorted) {
    if (!predicate(rom)) continue;
    matches.push(rom);
    size += rom.size ?? 0;
  }
  return { roms: matches, size, total: sorted.length };
}
