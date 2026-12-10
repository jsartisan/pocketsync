import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

/** The frontends, ports, drivers and PC game apps for this device. */
export const useAppsQuery = () =>
  useQuery({ queryKey: queryKeys.roms.apps(), queryFn: () => window.apps.overview() });
