import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export const useStorageDevicesQuery = () =>
  useQuery({ queryKey: queryKeys.devices.storage(), queryFn: () => window.device.listStorage() });
