import { toast } from 'ui/components/Toast';

import type { EmulatorId } from '@/types/emulator';

const MB = 1024 * 1024;

/** An emulator install that failed. Its toast already told the user, so callers don't toast it again. */
export class EmulatorInstallError extends Error {}

function describeProgress(received: number, total: number | null): string {
  const done = (received / MB).toFixed(1);
  if (!total) return `${done} MB downloaded`;
  return `${done} of ${(total / MB).toFixed(1)} MB`;
}

/** Putting an emulator on this device, or replacing it with its newest release. */
export type EmulatorInstallStep = 'install' | 'update';

const STEP_TEXT: Record<EmulatorInstallStep, { running: string; done: string }> = {
  install: { running: 'Installing', done: 'installed' },
  update: { running: 'Updating', done: 'updated' },
};

/**
 * Installs or updates the emulator with a toast that names it and shows the download as it runs.
 * Throws the backend's message when it fails.
 */
export async function installEmulatorWithProgress(
  emulator: { id: EmulatorId; name: string },
  step: EmulatorInstallStep = 'install'
) {
  const toastId = `install-${emulator.id}`;
  const title = `${STEP_TEXT[step].running} ${emulator.name}…`;
  toast.loading(title, { id: toastId, description: 'Starting download' });
  const unsubscribe = window.emulator.onInstallProgress(({ emulatorId, received, total }) => {
    if (emulatorId !== emulator.id) return;
    toast.loading(title, { id: toastId, description: describeProgress(received, total) });
  });
  try {
    const result = await window.emulator[step](emulator.id);
    if (!result.success && result.error === 'opened-play-store') {
      const message = result.userMessage ?? result.error;
      toast.info(message, { id: toastId, description: undefined });
      throw new EmulatorInstallError(message);
    }
    if (!result.success) throw new Error(result.userMessage ?? result.error);
    toast.success(`${emulator.name} ${STEP_TEXT[step].done}.`, {
      id: toastId,
      description: undefined,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    toast.error(message, { id: toastId, description: undefined });
    throw new EmulatorInstallError(message, { cause: error });
  } finally {
    unsubscribe();
  }
}
