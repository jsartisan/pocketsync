import { useQuery } from '@tanstack/react-query';

import { announcesDriveChanges } from '@/shared/lib/this-device';
import { queryKeys } from '@/shared/model/query-keys';

import { driveRecheckInterval } from '../model/shelf';

export const useRomsQuery = () =>
  useQuery({
    queryKey: queryKeys.roms.list(),
    queryFn: () => window.rom.list(),
    refetchInterval: (query) =>
      announcesDriveChanges() ? false : driveRecheckInterval(query.state.data),
  });
