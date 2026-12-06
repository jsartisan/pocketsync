import { safeStorage } from 'electron';
import { utils } from 'ssh2';
import logger from 'electron-log/main';

import { settings } from '@main/db/queries';
import { isSecureStorageAvailable } from '@main/db/queries/integrations';
import type { PairNetworkDeviceRequest, RemoteDevice } from '@/types/device';

import { connect, shellQuote, type SshSession } from './ssh';

const log = logger.scope('device:ssh');

const PRIVATE_KEY = 'device.ssh.privateKey';
const PUBLIC_KEY = 'device.ssh.publicKey';

type PairNetworkDeviceInput = Omit<PairNetworkDeviceRequest, 'name' | 'profileId'>;

type Identity = { privateKey: string; publicKey: string };

/** Pocketsync's own SSH key, made once and kept encrypted by the OS. */
async function loadOrCreateIdentity(): Promise<Identity> {
  const storedPrivate = settings.get(PRIVATE_KEY);
  const publicKey = settings.get(PUBLIC_KEY);
  if (storedPrivate && publicKey) {
    const { result } = await safeStorage.decryptStringAsync(Buffer.from(storedPrivate, 'base64'));
    return { privateKey: result, publicKey };
  }

  if (!(await isSecureStorageAvailable())) {
    throw new Error('Secure storage is not available, so Pocketsync cannot keep its SSH key.');
  }
  const pair = utils.generateKeyPairSync('ed25519', { comment: 'pocketsync' });
  const encrypted = await safeStorage.encryptStringAsync(pair.private);
  settings.set(PRIVATE_KEY, encrypted.toString('base64'));
  settings.set(PUBLIC_KEY, pair.public);
  log.info('Created Pocketsync SSH key');
  return { privateKey: pair.private, publicKey: pair.public };
}

const FIND_EMULATION_ROOTS = [
  'for d in /run/media/*/Emulation /run/media/*/*/Emulation "$HOME/Emulation"; do',
  '  [ -d "$d" ] && dirname "$d";',
  'done; true',
].join(' ');

/** An Emulation folder that already exists (EmuDeck's), SD card first, else home. */
async function findEmulationRoot(session: SshSession): Promise<string> {
  const [existing] = (await session.run(FIND_EMULATION_ROOTS)).split('\n').filter(Boolean);
  return existing ?? (await session.run('printf %s "$HOME"'));
}

function authorizeKeyCommand(publicKey: string): string {
  const key = shellQuote(publicKey.trim());
  return [
    'umask 077',
    'mkdir -p ~/.ssh',
    'touch ~/.ssh/authorized_keys',
    `(grep -qxF ${key} ~/.ssh/authorized_keys || echo ${key} >> ~/.ssh/authorized_keys)`,
  ].join(' && ');
}

/**
 * Signs in once with the device password, installs Pocketsync's key and pins the
 * host key. The password is used for this one connection and never stored.
 */
export async function pairNetworkDevice(input: PairNetworkDeviceInput): Promise<RemoteDevice> {
  const { password, label, ...address } = input;
  const identity = await loadOrCreateIdentity();

  const session = await connect(address, { password });
  try {
    await session.run(authorizeKeyCommand(identity.publicKey));
    const root = await findEmulationRoot(session);
    log.info(`Paired ${address.username}@${address.host}, Emulation root ${root}`);
    return { kind: 'ssh', label, ...address, hostKey: session.hostKey, root };
  } finally {
    session.close();
  }
}

/** Opens a key-authenticated session to a paired device, refusing a changed host key. */
export async function openNetworkDevice(device: RemoteDevice): Promise<SshSession> {
  const { privateKey } = await loadOrCreateIdentity();
  return connect(device, { privateKey }, device.hostKey);
}

export type RemoteSpace = { freeBytes: number; totalBytes: number };

export async function readRemoteSpace(session: SshSession, dir: string): Promise<RemoteSpace> {
  const line = (await session.run(`df -Pk ${shellQuote(dir)} | tail -n 1`)).trim().split(/\s+/);
  return { totalBytes: Number(line[1]) * 1024, freeBytes: Number(line[3]) * 1024 };
}
