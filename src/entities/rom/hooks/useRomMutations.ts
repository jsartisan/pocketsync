import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'ui/components/Toast';

import { queryKeys } from '@/shared/model/query-keys';
import type { ApiResult } from '@/types/electron-api';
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

/** Throws the main process's `userMessage`, with its error code as the `cause`. */
function unwrap(result: ApiResult<void>): void {
  if (!result.success) throw new Error(result.userMessage ?? result.error, { cause: result.error });
}

const INSTALL_TOAST_ID = 'install-retroarch';

/** Installs RetroArch, then plays the ROM that found it missing. */
function useInstallAndPlayMutation() {
  return useMutation({
    mutationFn: async (romId: string) => {
      unwrap(await window.emulator.install('retroarch'));
      unwrap(await window.emulator.play(romId));
    },
    onMutate: () => {
      toast.loading('Installing RetroArch…', { id: INSTALL_TOAST_ID });
    },
    onSuccess: () => {
      toast.success('RetroArch installed.', { id: INSTALL_TOAST_ID });
    },
    onError: (error) => {
      toast.error(error.message, { id: INSTALL_TOAST_ID });
    },
    meta: { errorToast: false },
  });
}

/**
 * Launches the ROM in its emulator. A failure toasts the main process's reason, and a missing
 * RetroArch comes with an action that installs it and then plays the ROM.
 */
export function usePlayRomMutation() {
  const installAndPlay = useInstallAndPlayMutation();
  return useMutation({
    mutationFn: async (romId: string) => unwrap(await window.emulator.play(romId)),
    onError: (error, romId) => {
      if (error.cause !== 'emulator-not-installed') {
        toast.error(error.message);
        return;
      }
      toast.error(error.message, {
        description: 'Pocketsync can download the official build and add it to Applications.',
        duration: 15_000,
        action: { label: 'Install RetroArch', onClick: () => installAndPlay.mutate(romId) },
      });
    },
    meta: { errorToast: false },
  });
}
