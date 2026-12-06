import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';
import type { RomDatabaseStats } from '@/types/rom';

const EMPTY_STATS: RomDatabaseStats = {
  totalRoms: 0,
  totalSizeBytes: 0,
  systemCounts: {},
  tagStats: {},
};

export const useRomStatsQuery = () => {
  const query = useQuery({ queryKey: queryKeys.roms.stats(), queryFn: () => window.rom.stats() });
  return { ...query, stats: query.data ?? EMPTY_STATS };
};
