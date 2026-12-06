import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';
import type { AppSettings } from '@/types/settings';

export function useUpdateAppSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: Partial<AppSettings>) => window.settings.update(update),
    onMutate: async (update) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.settings.app() });
      const previous = queryClient.getQueryData<AppSettings>(queryKeys.settings.app());
      if (previous) queryClient.setQueryData(queryKeys.settings.app(), { ...previous, ...update });
      return { previous };
    },
    onError: (_error, _update, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.settings.app(), context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.settings.app() }),
    meta: { errorMessage: 'Failed to save settings.' },
  });
}
