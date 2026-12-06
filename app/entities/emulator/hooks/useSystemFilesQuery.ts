import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

/** The BIOS, keys and firmware the library's systems need, and which the library has. */
export const useSystemFilesQuery = () =>
  useQuery({
    queryKey: queryKeys.roms.systemFiles(),
    queryFn: () => window.emulator.systemFiles(),
  });
