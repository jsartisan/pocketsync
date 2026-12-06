import os from 'node:os';
import path from 'node:path';
import { app, ipcMain } from 'electron';
import logger from 'electron-log/main';

import { getDatabaseBaseDir } from '@main/db';
import { roms, settings } from '@main/db/queries';
import { validateRomExists } from '@main/roms/romValidation';
import { EMULATORS } from '@main/emulators/catalog';
import { libraryLayout } from '@main/emulators/libraryLayout';
import { buildLaunchCommand, launchErrorMessage } from '@main/emulators/launch';
import { ensureCore, isInstalled, launch } from '@main/emulators/macos';
import type { CpuArch } from '@main/emulators/types';
import type { ApiResult } from '@/types/electron-api';

const log = logger.scope('emulator');

const failure = (error: string, userMessage: string): ApiResult<void> => ({
  success: false,
  error,
  userMessage,
});

async function playRom(romId: string): Promise<ApiResult<void>> {
  if (process.platform !== 'darwin') {
    return failure('unsupported-platform', 'Playing games is only supported on macOS for now.');
  }
  const arch = process.arch;
  if (arch !== 'arm64' && arch !== 'x64') {
    return failure('unsupported-arch', `Playing games isn't supported on ${arch} Macs.`);
  }

  const rom = roms.findById(romId);
  if (!rom) return failure('rom-not-found', 'This ROM is no longer in your library.');

  const { filePathExists, volumeDisconnected } = await validateRomExists(rom, true);
  if (volumeDisconnected) {
    return failure(
      'volume-disconnected',
      "The drive with this ROM isn't connected. Plug it in and try again."
    );
  }
  if (!filePathExists) {
    return failure('rom-file-missing', `The ROM file is missing: ${rom.filePath}`);
  }

  const libraryRoot = settings.get('libraryPath') ?? path.join(getDatabaseBaseDir(), 'library');
  // One file per system, so a second launch can't rewrite the first one's save folders before RetroArch reads them.
  const appendConfigFile = path.join(
    app.getPath('userData'),
    'emulators',
    `retroarch-${rom.system}.cfg`
  );
  const plan = buildLaunchCommand('macos', 'retroarch', rom, libraryLayout(libraryRoot), {
    homeDir: os.homedir(),
    arch: arch satisfies CpuArch,
    appendConfigFile,
  });
  if (!plan.ok) return failure(plan.error.kind, launchErrorMessage(plan.error));

  const spec = EMULATORS.retroarch.hosts.macos;
  if (!spec || !(await isInstalled(spec))) {
    return failure(
      'emulator-not-installed',
      "RetroArch isn't installed. Get it from retroarch.com."
    );
  }

  try {
    await ensureCore(plan.launch.core);
  } catch (error) {
    log.error('Core download failed', error);
    return failure(String(error), "Couldn't download the RetroArch core for this system.");
  }

  try {
    await launch(plan.launch, appendConfigFile);
  } catch (error) {
    log.error('RetroArch launch failed', error);
    return failure(String(error), "Couldn't start RetroArch.");
  }
  return { success: true, data: undefined };
}

export function registerEmulatorIpc() {
  ipcMain.handle('emulator:play', (_, romId: string) => playRom(romId));
}
