import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export const useDevicesQuery = () =>
  useQuery({ queryKey: queryKeys.devices.list(), queryFn: () => window.device.list() });
