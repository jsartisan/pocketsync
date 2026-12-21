import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

/** Free space for installed games, and which button confirms in ES-DE. */
export const useSetupStatusQuery = () =>
  useQuery({
    queryKey: queryKeys.roms.setupStatus(),
    queryFn: () => window.emulator.setupStatus(),
  });
