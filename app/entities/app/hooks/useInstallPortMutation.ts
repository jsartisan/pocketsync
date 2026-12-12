import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { PortStatus } from '@/types/app';
import { queryKeys } from '@/shared/model/query-keys';
import { installAppWithProgress } from '@/shared/lib/install-emulator';

/** Installs a Recompa port, with a progress toast that reports failures. */
export function useInstallPortMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (port: PortStatus) =>
      installAppWithProgress(port, () => window.apps.installPort(port.id)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.roms.ports() }),
    meta: { errorToast: false },
  });
}
