import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export const useUsbPhonesQuery = () =>
  useQuery({
    queryKey: queryKeys.devices.usbPhones(),
    queryFn: () => window.device.listUsbPhones(),
  });
