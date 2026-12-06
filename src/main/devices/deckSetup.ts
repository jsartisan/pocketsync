import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import logger from 'electron-log/main';

import { devices } from '@main/db/queries';
import { getDeviceProfile, listRoms } from '@main/roms/romDatabase';
import { getMediaRoot } from '@main/media/mediaRoot';
import { steamGridArtPaths } from '@main/media/steamgriddb';
import { planSteamShortcuts, type SteamGame } from '@main/emulators/steamos/steamPlan';
import type { DeviceProfile } from '@romie/device-profiles';
import { esdeSteamDeckPackage, planDeckSetup } from '@main/emulators/steamos/plan';
import { nodeSetupHost, runDeckSetup } from '@main/emulators/steamos';
import type { ApiResult, DeckSetupStepResult } from '@/types/electron-api';

const log = logger.scope('deck-setup');
const execFileAsync = promisify(execFile);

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

const STEAM_USERDATA = '.local/share/Steam/userdata';

async function steamConfigDirs(homeDir: string): Promise<string[]> {
  const userdata = path.join(homeDir, STEAM_USERDATA);
  const ids = await fs.readdir(userdata).catch(() => [] as string[]);
  return ids
    .filter((id) => /^\d+$/.test(id) && id !== '0')
    .map((id) => path.join(userdata, id, 'config'));
}

async function isSteamRunning(): Promise<boolean> {
  try {
    await execFileAsync('pgrep', ['-x', 'steam']);
    return true;
  } catch {
    return false;
  }
}

/** The library ROMs already synced to the device, at whichever name the sync gave them. */
async function syncedGames(root: string, profile: DeviceProfile): Promise<SteamGame[]> {
  const mediaRoot = getMediaRoot();
  const games: SteamGame[] = [];
  for (const rom of await listRoms()) {
    const mapping = profile.systemMappings[rom.system];
    if (!mapping) continue;
    const dir = path.join(root, profile.romBasePath, mapping.folderName);
    const names = [rom.filename, `${rom.displayName}${path.extname(rom.filename)}`];
    for (const name of names) {
      const romPath = path.join(dir, name);
      if (
        !(await fs.access(romPath).then(
          () => true,
          () => false
        ))
      )
        continue;
      games.push({
        appName: rom.displayName,
        system: rom.system,
        romPath,
        art: await steamGridArtPaths(mediaRoot, rom),
      });
      break;
    }
  }
  return games;
}

/** Adds each synced game to Steam as a shortcut that opens it in RetroArch, with its library art. */
export async function addGamesToSteam(deviceId: string): Promise<ApiResult<DeckSetupStepResult[]>> {
  if (process.platform !== 'linux') {
    return {
      success: false,
      error: 'Not Linux',
      userMessage: 'Run Pocketsync on the Steam Deck itself.',
    };
  }
  const device = devices.findById(deviceId);
  const profile = device && (await getDeviceProfile(device.profileId));
  if (!device || !profile || !('mount' in device.deviceInfo)) {
    return {
      success: false,
      error: `Device ${deviceId} not found`,
      userMessage: 'Device not found.',
    };
  }
  if (await isSteamRunning()) {
    return {
      success: false,
      error: 'Steam is running',
      userMessage:
        'Close Steam first (Steam menu, then Exit), because it overwrites its shortcuts when it quits.',
    };
  }

  const homeDir = os.homedir();
  const configDirs = await steamConfigDirs(homeDir);
  if (configDirs.length === 0) {
    return {
      success: false,
      error: 'No Steam userdata',
      userMessage: 'Sign in to Steam on this Deck once, then try again.',
    };
  }
  const games = await syncedGames(device.deviceInfo.mount, profile);
  const steps = planSteamShortcuts({ homeDir, steamConfigDirs: configDirs, games });
  log.info(`Adding ${games.length} games to ${configDirs.length} Steam accounts`);
  return { success: true, data: await runDeckSetup(steps, nodeSetupHost) };
}
