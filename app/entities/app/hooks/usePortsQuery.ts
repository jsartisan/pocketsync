import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

/** Every Android port in the Recompa catalog. Throws the backend's message when it can't load. */
export const usePortsQuery = () =>
  useQuery({
    queryKey: queryKeys.roms.ports(),
    queryFn: async () => {
      const result = await window.apps.ports();
      if (!result.success) throw new Error(result.userMessage ?? result.error);
      return result.data;
    },
  });
