/**
 * Represents a storage device on the system (E.g. SD card, USB drive, etc).
 */
export interface StorageDevice {
  /** Absent on devices saved before network devices existed. */
  kind?: 'drive';
  type: string;
  fsType: string;
  mount: string;
  size: number;
  uuid: string;
  label: string;
  removable: boolean;
  protocol: string;
}

/**
 * A device reached over the network with SSH, such as a Steam Deck on Wi-Fi.
 * Pocketsync signs in with its own key, installed during pairing; no password is kept.
 */
export interface RemoteDevice {
  kind: 'ssh';
  label: string;
  host: string;
  port: number;
  username: string;
  /** SHA-256 of the host key seen at pairing, checked on every connection. */
  hostKey: string;
  /** Folder on the device that holds Emulation/, e.g. /home/deck or an SD card mount. */
  root: string;
}

/** What the pairing form sends. The password is used once and never stored. */
export interface PairNetworkDeviceRequest {
  name: string;
  profileId: string;
  label: string;
  host: string;
  port: number;
  username: string;
  password: string;
}

export type DeviceConnection = StorageDevice | RemoteDevice;

export function isRemoteDevice(connection: DeviceConnection): connection is RemoteDevice {
  return connection.kind === 'ssh';
}

/**
 * Represents a device chosen for ROM synchronization in ROMie.
 */
export interface Device {
  id: string;
  name: string;
  profileId: string;
  deviceInfo: DeviceConnection;
  tags?: string[] | null;
  createdAt: Date;
  updatedAt: Date;

  /** @deprecated Use `createdAt` instead */
  addedAt?: number;
  /** @deprecated Not used, will be removed in future version */
  lastSeenAt?: number;
  /** @deprecated Not used, will be removed in future version */
  lastSyncedAt?: number;
}

export interface BiosFile {
  filename: string; // e.g., "gba_bios.bin"
  required: boolean; // true if required, false if optional
  description?: string;
}
