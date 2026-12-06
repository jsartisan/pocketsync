import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';
import type { Rom } from '@/types/rom';

/** Every ROM write changes the list and the sidebar counts, so each one refetches both. */
function useInvalidateRoms() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.roms.all });
}

export function useUpdateRomMutation() {
  const invalidate = useInvalidateRoms();
  return useMutation({
    mutationFn: ({ id, update }: { id: string; update: Partial<Rom> }) =>
      window.rom.update(id, update),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to update ROM.' },
  });
}

export function useRemoveRomsMutation() {
  const invalidate = useInvalidateRoms();
  return useMutation({
    mutationFn: ({ ids, deleteFile = false }: { ids: string[]; deleteFile?: boolean }) =>
      window.rom.remove([...ids], deleteFile),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to remove ROMs.' },
  });
}

export function useScanRomsMutation() {
  const invalidate = useInvalidateRoms();
  return useMutation({
    mutationFn: () => window.rom.scan(),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to import ROMs.' },
  });
}

export function useRefreshRomsMutation() {
  const invalidate = useInvalidateRoms();
  return useMutation({
    mutationFn: () => window.rom.refresh(),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to refresh ROM availability.' },
  });
}

/** Launches the ROM in its emulator. A failure toasts the main process's reason, such as a missing emulator. */
export function usePlayRomMutation() {
  return useMutation({
    mutationFn: async (romId: string) => {
      const result = await window.emulator.play(romId);
      if (!result.success) throw new Error(result.userMessage ?? result.error);
    },
  });
}
