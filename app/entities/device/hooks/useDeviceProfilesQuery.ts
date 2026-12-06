import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export const useDeviceProfilesQuery = () =>
  useQuery({ queryKey: queryKeys.devices.profiles(), queryFn: () => window.device.listProfiles() });
