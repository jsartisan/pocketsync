import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'ui/components/Toast';

import { queryKeys } from '@/shared/model/query-keys';
import { EmulatorInstallError, installEmulatorWithProgress } from '@/shared/lib/install-emulator';
import type {
  ApiResult,
  CoreUnchecked,
  EmulatorMissing,
  PatchedRom,
  PlayResult,
} from '@/types/electron-api';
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
function unwrap<T>(result: ApiResult<T>): T {
  if (!result.success) throw new Error(result.userMessage ?? result.error, { cause: result.error });
  return result.data;
}

/** A launch that needs an emulator installed first. */
class EmulatorMissingError extends Error {
  readonly emulator: EmulatorMissing['emulator'];

  constructor(result: EmulatorMissing) {
    super(result.userMessage, { cause: result.error });
    this.emulator = result.emulator;
  }
}

/** A RetroArch launch that waits for the user to say the game's core is downloaded. */
class CoreUncheckedError extends Error {
  constructor(result: CoreUnchecked) {
    super(result.userMessage, { cause: result.error });
  }
}

function unwrapPlay(result: PlayResult): void {
  if (!result.success && 'emulator' in result) throw new EmulatorMissingError(result);
  if (!result.success && 'core' in result) throw new CoreUncheckedError(result);
  unwrap(result);
}

/** Plays the ROM after the user says RetroArch has its core, so Pocketsync stops asking. */
function useCoreReadyPlayMutation() {
  return useMutation({
    mutationFn: async (romId: string) => unwrapPlay(await window.emulator.play(romId, true)),
    onError: (error) => toast.error(error.message),
    meta: { errorToast: false },
  });
}

async function openRetroArch() {
  const result = await window.emulator.open('retroarch');
  if (!result.success) toast.error(result.userMessage ?? result.error);
}

type InstallAndPlay = { romId: string; emulator: EmulatorMissing['emulator'] };

/** Installs the emulator the ROM found missing, showing its download, then plays the ROM. */
function useInstallAndPlayMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ romId, emulator }: InstallAndPlay) => {
      await installEmulatorWithProgress(emulator);
      unwrapPlay(await window.emulator.play(romId));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.roms.emulators() }),
    onError: (error) => {
      if (!(error instanceof EmulatorInstallError)) toast.error(error.message);
    },
    meta: { errorToast: false },
  });
}

/**
 * Launches the ROM in its emulator. When the emulator is missing it installs it first, with a
 * progress toast, and then plays. Any other failure toasts the backend's reason.
 */
export function usePlayRomMutation() {
  const installAndPlay = useInstallAndPlayMutation();
  const coreReadyPlay = useCoreReadyPlayMutation();
  return useMutation({
    mutationFn: async (romId: string) => unwrapPlay(await window.emulator.play(romId)),
    onError: (error, romId) => {
      if (error instanceof EmulatorMissingError) {
        installAndPlay.mutate({ romId, emulator: error.emulator });
        return;
      }
      if (error instanceof CoreUncheckedError) {
        toast(error.message, {
          id: `core-${romId}`,
          duration: Infinity,
          action: { label: 'I have it, play', onClick: () => coreReadyPlay.mutate(romId) },
          cancel: { label: 'Open RetroArch', onClick: openRetroArch },
        });
        return;
      }
      toast.error(error.message);
    },
    meta: { errorToast: false },
  });
}

export type InstallRomVariables = { romId: string; name: string; system: Rom['system'] };

/**
 * Installs the game on this device. A missing emulator installs first, in its own step with a
 * download toast, then the game copies over.
 */
export function useInstallRomMutation() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateRoms();
  return useMutation({
    mutationFn: async ({ romId, name, system }: InstallRomVariables) => {
      const overview = await queryClient.fetchQuery({
        queryKey: queryKeys.roms.emulators(),
        queryFn: () => window.emulator.overview(),
      });
      const missing = overview.emulators.find(
        (emulator) => emulator.state === 'missing' && emulator.systems.includes(system)
      );
      if (missing) await installEmulatorWithProgress(missing);
      toast.loading(`Copying ${name} to this device…`, { id: `install-rom-${romId}` });
      unwrap(await window.emulator.installGame(romId));
    },
    onSuccess: (_, { romId, name }) => {
      toast.success(`${name} is installed on this device.`, { id: `install-rom-${romId}` });
    },
    onError: (error, { romId }) => {
      if (error instanceof EmulatorInstallError) return;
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

/**
 * Asks for a patch and adds the patched game as a new ROM, leaving the original as it was. A
 * refused patch toasts the backend's reason, such as a patch made for another version.
 */
export function usePatchRomMutation() {
  const invalidate = useInvalidateRoms();
  const handleSuccess = (patched: PatchedRom | null) => {
    if (!patched) return;
    toast.success('Patched', { description: `Added ${patched.displayName} to your library.` });
  };
  const handleError = (error: Error) => toast.error(error.message);
  return useMutation({
    mutationFn: async (romId: string) => unwrap(await window.rom.patch(romId)),
    onSuccess: handleSuccess,
    onError: handleError,
    onSettled: invalidate,
    meta: { errorToast: false },
  });
}
