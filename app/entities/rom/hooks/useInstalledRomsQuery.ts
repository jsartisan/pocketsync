import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

/** IDs of the games installed on this device. */
export const useInstalledRomsQuery = () =>
  useQuery({
    queryKey: queryKeys.roms.installed(),
    queryFn: () => window.emulator.installedGames(),
    select: (ids) => new Set(ids),
  });
