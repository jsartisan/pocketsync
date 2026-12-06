import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

// Stale at once, so every visit to the device page checks the card again.
export const useDeviceMountQuery = (deviceId: string) =>
  useQuery({
    queryKey: queryKeys.devices.mount(deviceId),
    queryFn: () => window.device.checkDeviceMount(deviceId),
    staleTime: 0,
  });
