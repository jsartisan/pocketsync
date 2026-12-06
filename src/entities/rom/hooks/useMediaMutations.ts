import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export function useDownloadMediaMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => window.media.download(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.media.covers() }),
    meta: { errorMessage: 'Failed to download covers.' },
  });
}

export function useChooseLibraryPathMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => window.media.chooseLibraryPath(),
    onSuccess: async (picked) => {
      if (!picked) return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings.app() });
      await queryClient.invalidateQueries({ queryKey: queryKeys.media.covers() });
    },
    meta: { errorMessage: 'Failed to set the library folder.' },
  });
}
