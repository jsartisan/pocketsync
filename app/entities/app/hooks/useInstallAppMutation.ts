import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { AppStatus } from '@/types/app';
import { queryKeys } from '@/shared/model/query-keys';
import { installAppWithProgress } from '@/shared/lib/install-emulator';

/** Installs an app from its newest GitHub release, with a progress toast that reports failures. */
export function useInstallAppMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (app: AppStatus) => installAppWithProgress(app),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.roms.apps() }),
    meta: { errorToast: false },
  });
}
