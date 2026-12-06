import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

/** The emulators the library's systems need on this device. */
export const useEmulatorsQuery = () =>
  useQuery({ queryKey: queryKeys.roms.emulators(), queryFn: () => window.emulator.overview() });
