import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export const useRomsQuery = () =>
  useQuery({ queryKey: queryKeys.roms.list(), queryFn: () => window.rom.list() });
