import { toast } from 'ui/components/Toast';

import type { EmulatorId } from '@/types/emulator';
import type { ApiResult } from '@/types/electron-api';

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

type InstallToast = {
  toastId: string;
  title: string;
  doneMessage: string;
  onProgress: (report: (received: number, total: number | null) => void) => () => void;
  run: () => Promise<ApiResult<void>>;
};

/** Runs an install with a toast that shows the download as it runs. Throws the backend's message. */
async function installWithToast({ toastId, title, doneMessage, onProgress, run }: InstallToast) {
  toast.loading(title, { id: toastId, description: 'Starting download' });
  const unsubscribe = onProgress((received, total) => {
    toast.loading(title, { id: toastId, description: describeProgress(received, total) });
  });
  try {
    const result = await run();
    if (!result.success && result.error === 'opened-play-store') {
      const message = result.userMessage ?? result.error;
      toast.info(message, { id: toastId, description: undefined });
      throw new EmulatorInstallError(message);
    }
    if (!result.success) throw new Error(result.userMessage ?? result.error);
    toast.success(doneMessage, { id: toastId, description: undefined });
  } catch (error) {
    if (error instanceof EmulatorInstallError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    toast.error(message, { id: toastId, description: undefined });
    throw new EmulatorInstallError(message, { cause: error });
  } finally {
    unsubscribe();
  }
}

/**
 * Installs or updates the emulator with a toast that names it and shows the download as it runs.
 * Throws the backend's message when it fails.
 */
export function installEmulatorWithProgress(
  emulator: { id: EmulatorId; name: string },
  step: EmulatorInstallStep = 'install'
) {
  return installWithToast({
    toastId: `install-${emulator.id}`,
    title: `${STEP_TEXT[step].running} ${emulator.name}…`,
    doneMessage: `${emulator.name} ${STEP_TEXT[step].done}.`,
    onProgress: (report) =>
      window.emulator.onInstallProgress(({ emulatorId, received, total }) => {
        if (emulatorId === emulator.id) report(received, total);
      }),
    run: () => window.emulator[step](emulator.id),
  });
}

/** Installs an app or a port from the Apps tab with the same progress toast. */
export function installAppWithProgress(
  app: { id: string; name: string },
  run: () => Promise<ApiResult<void>> = () => window.apps.install(app.id)
) {
  return installWithToast({
    toastId: `install-app-${app.id}`,
    title: `Installing ${app.name}…`,
    doneMessage: `${app.name} installed.`,
    onProgress: (report) =>
      window.apps.onInstallProgress(({ appId, received, total }) => {
        if (appId === app.id) report(received, total);
      }),
    run,
  });
}
