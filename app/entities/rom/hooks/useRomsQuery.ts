import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

import { driveRecheckInterval } from '../model/shelf';

export const useRomsQuery = () =>
  useQuery({
    queryKey: queryKeys.roms.list(),
    queryFn: () => window.rom.list(),
    refetchInterval: (query) => driveRecheckInterval(query.state.data),
  });
