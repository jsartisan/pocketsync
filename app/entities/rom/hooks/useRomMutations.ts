import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'ui/components/Toast';

import { queryKeys } from '@/shared/model/query-keys';
import type { ApiResult, EmulatorMissing, PlayResult } from '@/types/electron-api';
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

/** An import can also save the library folder it was imported from, so it refetches settings too. */
export function useScanRomsMutation() {
  const queryClient = useQueryClient();
  const invalidateRoms = useInvalidateRoms();
  const handleSettled = () =>
    Promise.all([
      invalidateRoms(),
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.app() }),
    ]);
  return useMutation({
    mutationFn: () => window.rom.scan(),
    onSettled: handleSettled,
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

/** A launch that needs an emulator installed first. */
class EmulatorMissingError extends Error {
  readonly emulator: EmulatorMissing['emulator'];

  constructor(result: EmulatorMissing) {
    super(result.userMessage, { cause: result.error });
    this.emulator = result.emulator;
  }
}

function unwrapPlay(result: PlayResult): void {
  if (!result.success && 'emulator' in result) throw new EmulatorMissingError(result);
  unwrap(result);
}

type InstallAndPlay = { romId: string; emulator: EmulatorMissing['emulator'] };

/** Installs the emulator the ROM found missing, then plays the ROM. */
function useInstallAndPlayMutation() {
  return useMutation({
    mutationFn: async ({ romId, emulator }: InstallAndPlay) => {
      unwrap(await window.emulator.install(emulator.id));
      unwrapPlay(await window.emulator.play(romId));
    },
    onMutate: ({ emulator }) => {
      toast.loading(`Installing ${emulator.name}…`, { id: `install-${emulator.id}` });
    },
    onSuccess: (_, { emulator }) => {
      toast.success(`${emulator.name} installed.`, { id: `install-${emulator.id}` });
    },
    onError: (error, { emulator }) => {
      toast.error(error.message, { id: `install-${emulator.id}` });
    },
    meta: { errorToast: false },
  });
}

/**
 * Launches the ROM in its emulator. A failure toasts the main process's reason, and a missing
 * emulator comes with an action that installs it and then plays the ROM.
 */
export function usePlayRomMutation() {
  const installAndPlay = useInstallAndPlayMutation();
  return useMutation({
    mutationFn: async (romId: string) => unwrapPlay(await window.emulator.play(romId)),
    onError: (error, romId) => {
      if (!(error instanceof EmulatorMissingError)) {
        toast.error(error.message);
        return;
      }
      const { emulator } = error;
      const handleInstall = () => installAndPlay.mutate({ romId, emulator });
      toast.error(error.message, {
        description: 'Pocketsync can download the official build and add it to Applications.',
        duration: 15_000,
        action: { label: `Install ${emulator.name}`, onClick: handleInstall },
      });
    },
    meta: { errorToast: false },
  });
}

export type InstallRomVariables = { romId: string; name: string };

/** Installs the game on this device, toasting its progress. */
export function useInstallRomMutation() {
  const invalidate = useInvalidateRoms();
  return useMutation({
    mutationFn: async ({ romId }: InstallRomVariables) =>
      unwrap(await window.emulator.installGame(romId)),
    onMutate: ({ romId, name }) => {
      toast.loading(`Installing ${name}…`, { id: `install-rom-${romId}` });
    },
    onSuccess: (_, { romId, name }) => {
      toast.success(`${name} is installed on this device.`, { id: `install-rom-${romId}` });
    },
    onError: (error, { romId }) => {
      toast.error(error.message, { id: `install-rom-${romId}` });
    },
    onSettled: invalidate,
    meta: { errorToast: false },
  });
}

/** Deletes the game's local copy. The library's file stays. */
export function useRemoveInstalledRomMutation() {
  const invalidate = useInvalidateRoms();
  return useMutation({
    mutationFn: async (romId: string) => unwrap(await window.emulator.removeGame(romId)),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to remove the game from this device.' },
  });
}
