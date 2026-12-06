import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';
import type { EmulatorStatus } from '@/types/emulator';
import { installEmulatorWithProgress } from '@/shared/lib/install-emulator';

/**
 * Installs each missing emulator and updates each outdated one in turn, each with its own progress
 * toast. Stops at the first failure.
 */
export function useInstallEmulatorsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (emulators: EmulatorStatus[]) => {
      for (const emulator of emulators) {
        const step = emulator.state === 'update-available' ? 'update' : 'install';
        await installEmulatorWithProgress(emulator, step);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.roms.emulators() }),
    meta: { errorToast: false },
  });
}
