import { isRemoteDevice, type Device, type StorageDevice } from '@/types/device';

const SIZE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

/** Decimal units, so a card reads the size printed on it ("64 GB"). */
export function formatStorageSize(bytes: number) {
  if (!bytes) return '0 B';
  const unit = Math.min(SIZE_UNITS.length - 1, Math.floor(Math.log(bytes) / Math.log(1000)));
  return `${Math.round(bytes / Math.pow(1000, unit))} ${SIZE_UNITS[unit]}`;
}

export function deviceUsingStorage(storage: StorageDevice, devices: Device[]) {
  return devices.find(
    ({ deviceInfo }) => !isRemoteDevice(deviceInfo) && deviceInfo.uuid === storage.uuid
  );
}
