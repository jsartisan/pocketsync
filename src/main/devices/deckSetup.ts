import os from 'node:os';
import logger from 'electron-log/main';

import { devices } from '@main/db/queries';
import { listRoms } from '@main/roms/romDatabase';
import { esdeSteamDeckPackage, planDeckSetup } from '@main/emulators/steamos/plan';
import { nodeSetupHost, runDeckSetup } from '@main/emulators/steamos';
import type { ApiResult, DeckSetupStepResult } from '@/types/electron-api';

const log = logger.scope('deck-setup');

const ESDE_RELEASE_URL =
  'https://gitlab.com/es-de/emulationstation-de/-/raw/master/latest_release.json';

/** Installs ES-DE and RetroArch on the Deck Pocketsync runs on, set up for the device's folder. */
export async function setupSteamDeck(deviceId: string): Promise<ApiResult<DeckSetupStepResult[]>> {
  if (process.platform !== 'linux') {
    return {
      success: false,
      error: `Deck setup needs Linux, not ${process.platform}`,
      userMessage: 'Run Pocketsync on the Steam Deck itself to set it up.',
    };
  }

  const device = devices.findById(deviceId);
  if (!device) {
    return {
      success: false,
      error: `Device ${deviceId} not found`,
      userMessage: 'Device not found.',
    };
  }

  try {
    const release = await (await fetch(ESDE_RELEASE_URL)).json();
    const systems = [...new Set((await listRoms()).map((rom) => rom.system))];
    const steps = planDeckSetup({
      homeDir: os.homedir(),
      root: device.deviceInfo.mount,
      esde: esdeSteamDeckPackage(release),
      systems,
    });
    log.info(`Setting up ${device.name}: ${steps.length} steps`);
    return { success: true, data: await runDeckSetup(steps, nodeSetupHost) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error(`Deck setup failed: ${message}`);
    return { success: false, error: message, userMessage: `Setup couldn’t start: ${message}` };
  }
}
