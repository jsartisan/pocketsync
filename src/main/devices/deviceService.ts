import { dialog } from 'electron';
import logger from 'electron-log/main';
import si from 'systeminformation';
import fs from 'fs/promises';
import { addDevice, addDeviceProfile } from '@main/roms/romDatabase';
import { devices } from '@main/db/queries';
import { isDeviceSyncing } from '@main/ipc/sync';
import { AppError } from '@/errors';
import { openNetworkDevice, pairNetworkDevice as pair, readRemoteSpace } from './networkDevice';

import {
  isRemoteDevice,
  type Device,
  type PairNetworkDeviceRequest,
  type RemoteDevice,
  type StorageDevice,
} from '@/types/device';
import type { DeviceMountStatus, ApiResult } from '@/types/electron-api';
import type { DeviceProfile, DeviceProfileDraft } from '@romie/device-profiles';

const log = logger.scope('device');

export async function listStorage(): Promise<StorageDevice[]> {
  log.debug('[STORAGE] Starting storage device enumeration');

  const [blockDevices, fileSystems] = await Promise.all([si.blockDevices(), si.fsSize()]);

  log.debug(
    `[STORAGE] Found ${blockDevices.length} block devices, ${fileSystems.length} filesystems`
  );

  const validDevices: StorageDevice[] = [];

  blockDevices.forEach((device) => {
    const deviceLabel = device.label || device.name || 'Unnamed Device';

    if (device.removable) {
      const fs = fileSystems.find(({ mount }) => mount === device.mount);

      if (fs) {
        validDevices.push({
          ...device,
          label: device.label || 'Unnamed Device',
          size: fs.size,
        });
        log.debug(`[STORAGE] Added removable device: ${deviceLabel} at ${device.mount}`);
      } else {
        log.warn(
          `[STORAGE] Removable device ${deviceLabel} has no filesystem match (mount: ${device.mount})`
        );
      }
    }
  });

  log.info(`[STORAGE] Found ${validDevices.length} valid removable storage devices`);

  return validDevices;
}

export async function createDevice(data: Device): Promise<Device> {
  try {
    return await addDevice(data);
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Unknown error';
    throw new Error(`Failed to create device: ${reason}`, { cause: err });
  }
}

/** Pairs a device over SSH and saves it. Errors come back as a message the form can show. */
export async function pairNetworkDevice({
  name,
  profileId,
  ...input
}: PairNetworkDeviceRequest): Promise<ApiResult<Device>> {
  try {
    const deviceInfo = await pair(input);
    return { success: true, data: await addDevice({ name, profileId, deviceInfo }) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error(`Pairing ${input.host} failed: ${message}`);
    return { success: false, error: message, userMessage: pairingMessage(message) };
  }
}

function pairingMessage(message: string): string {
  if (/authentication/i.test(message)) return 'Wrong username or password.';
  if (/ENOTFOUND|EAI_AGAIN/.test(message))
    return 'No device answered at that name on this network.';
  if (/ECONNREFUSED/.test(message)) return 'The device refused the connection. Is SSH turned on?';
  if (/timed out|ETIMEDOUT|EHOSTUNREACH/i.test(message))
    return 'The device did not answer. Is it awake and on the same Wi-Fi?';
  return message;
}

export async function removeDevice(id: string): Promise<ApiResult<void>> {
  if (isDeviceSyncing(id)) {
    return {
      success: false,
      error: `Device ${id} is syncing`,
      userMessage: 'Wait for the sync to finish before deleting this device.',
    };
  }

  // eslint-disable-next-line drizzle/enforce-delete-with-where -- query helper, not a raw drizzle delete
  if (!devices.delete(id)) {
    return {
      success: false,
      error: `Device ${id} not found`,
      userMessage: 'This device no longer exists.',
    };
  }

  log.info(`Removed device ${id}`);
  return { success: true, data: undefined };
}

export async function updateDevice(id: string, data: Partial<Device>): Promise<void> {
  log.warn('deviceService.updateDevice() is not implemented', id, data);
}

export async function checkDeviceMount(deviceId: string): Promise<DeviceMountStatus> {
  try {
    // Get the device to find its mount path
    const deviceList = devices.list();
    const device = deviceList.find((d) => d.id === deviceId);

    if (!device) {
      return { accessible: false };
    }
    if (isRemoteDevice(device.deviceInfo)) {
      return await checkNetworkDevice(device.deviceInfo);
    }
    if (!device.deviceInfo.mount) {
      return { accessible: false };
    }

    const mountPath = device.deviceInfo.mount;

    // Check if mount path is accessible
    try {
      await fs.access(mountPath);
    } catch {
      return { accessible: false };
    }

    // Get storage info for this mount path
    try {
      const fileSystems = await si.fsSize();
      const fsInfo = fileSystems.find((fs) => fs.mount === mountPath);

      if (fsInfo) {
        return spaceStatus(fsInfo.available, fsInfo.size);
      }
    } catch (error) {
      log.warn(`Failed to get storage info for ${mountPath}:`, error);
    }

    // Mount is accessible but couldn't get storage info
    return { accessible: true };
  } catch (error) {
    log.error(`Failed to check device mount for ${deviceId}:`, error);
    return { accessible: false };
  }
}

function spaceStatus(freeBytes: number, totalBytes: number): DeviceMountStatus {
  const toGB = (bytes: number) => `${(bytes / (1000 * 1000 * 1000)).toFixed(1)} GB`;
  return {
    accessible: true,
    freeSpace: toGB(freeBytes),
    totalSpace: toGB(totalBytes),
    freeBytes,
    totalBytes,
  };
}

async function checkNetworkDevice(device: RemoteDevice): Promise<DeviceMountStatus> {
  try {
    const session = await openNetworkDevice(device);
    try {
      const { freeBytes, totalBytes } = await readRemoteSpace(session, device.root);
      return spaceStatus(freeBytes, totalBytes);
    } finally {
      session.close();
    }
  } catch (error) {
    log.warn(`Network device ${device.host} is not reachable:`, error);
    return { accessible: false };
  }
}

export async function uploadProfile(): Promise<ApiResult<DeviceProfile | null>> {
  log.info('Prompting user to select device profile JSON file');
  const { filePaths, canceled } = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'JSON Files', extensions: ['json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
    title: 'Select Device Profile JSON File',
  });

  if (canceled || filePaths.length === 0) {
    return { success: true, data: null };
  }

  const filePath = filePaths[0];
  log.info(`User selected profile file: ${filePath}`);

  try {
    const fileContent = await fs.readFile(filePath, 'utf-8');
    const profileData = JSON.parse(fileContent) as DeviceProfileDraft;
    const profile = await addDeviceProfile(profileData);

    return { success: true, data: profile };
  } catch (error) {
    let message;
    let userMessage;

    if (error instanceof SyntaxError) {
      message = error.message;
      userMessage = 'Invalid file format. Device profiles should be valid JSON.';
    } else if (error instanceof AppError) {
      message = error.message;
      userMessage = error.userMessage;
    } else {
      message = error instanceof Error ? error.message : 'Unknown error';
      userMessage = 'An unexpected error occurred while uploading the profile.';
    }
    log.error(userMessage, error);

    return { success: false, error: message, userMessage };
  }
}
