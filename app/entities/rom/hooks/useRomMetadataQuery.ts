import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';
import type { Rom } from '@/types/rom';

/** RetroAchievements game data. Only verified ROMs with an RA hash can be looked up. */
export const useRomMetadataQuery = (rom: Rom | undefined, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.roms.metadata(rom?.id ?? ''),
    queryFn: () => window.ra.getGameInfoAndUserProgress(rom?.ramd5 ?? ''),
    enabled: enabled && !!rom?.verified && !!rom?.ramd5,
  });
