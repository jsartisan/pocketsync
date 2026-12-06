import fs from 'fs/promises';
import path from 'path';

import { isRemoteDevice, type Device, type RemoteDevice } from '@/types/device';
import { crc32sum } from '@main/roms/romUtils';

import { openNetworkDevice } from './networkDevice';
import { shellQuote, type SshSession } from './ssh';

/** Where a sync writes: a mounted drive, or a device over SSH. Paths are relative to the device root. */
export interface SyncTarget {
  readonly description: string;
  resolve(...segments: string[]): string;
  exists(target: string): Promise<boolean>;
  mkdirp(dir: string): Promise<void>;
  copyFile(source: string, target: string): Promise<void>;
  /** True when the copy at `target` matches the source file. */
  verify(source: { filePath: string; fileCrc32: string }, target: string): Promise<boolean>;
  remove(target: string): Promise<void>;
  close(): Promise<void>;
}

export async function openSyncTarget(device: Device): Promise<SyncTarget> {
  const info = device.deviceInfo;
  if (isRemoteDevice(info)) {
    return new SshTarget(info, await openNetworkDevice(info));
  }
  await fs.access(info.mount);
  return new DriveTarget(info.mount);
}

class DriveTarget implements SyncTarget {
  constructor(private readonly mount: string) {}

  get description() {
    return this.mount;
  }

  resolve(...segments: string[]) {
    return path.join(this.mount, ...segments);
  }

  async exists(target: string) {
    try {
      await fs.access(target);
      return true;
    } catch {
      return false;
    }
  }

  async mkdirp(dir: string) {
    await fs.mkdir(dir, { recursive: true });
  }

  copyFile(source: string, target: string) {
    return fs.copyFile(source, target);
  }

  async verify(source: { fileCrc32: string }, target: string) {
    return (await crc32sum({ filePath: target })) === source.fileCrc32;
  }

  remove(target: string) {
    return fs.rm(target, { recursive: true, force: true });
  }

  async close() {}
}

/** SFTP copies are integrity-checked by SSH itself, so verifying compares sizes only. */
class SshTarget implements SyncTarget {
  private readonly madeDirs = new Set<string>();

  constructor(
    private readonly device: RemoteDevice,
    private readonly session: SshSession
  ) {}

  get description() {
    return `${this.device.username}@${this.device.host}:${this.device.root}`;
  }

  resolve(...segments: string[]) {
    return path.posix.join(this.device.root, ...segments);
  }

  async exists(target: string) {
    const sftp = await this.session.sftp();
    return new Promise<boolean>((resolve) => sftp.stat(target, (error) => resolve(!error)));
  }

  async mkdirp(dir: string) {
    if (this.madeDirs.has(dir)) return;
    await this.session.run(`mkdir -p ${shellQuote(dir)}`);
    this.madeDirs.add(dir);
  }

  async copyFile(source: string, target: string) {
    const sftp = await this.session.sftp();
    await new Promise<void>((resolve, reject) =>
      sftp.fastPut(source, target, (error) => (error ? reject(error) : resolve()))
    );
  }

  async verify(source: { filePath: string }, target: string) {
    const sftp = await this.session.sftp();
    const [local, remoteSize] = await Promise.all([
      fs.stat(source.filePath),
      new Promise<number>((resolve, reject) =>
        sftp.stat(target, (error, stats) => (error ? reject(error) : resolve(stats.size)))
      ),
    ]);
    return local.size === remoteSize;
  }

  async remove(target: string) {
    await this.session.run(`rm -rf -- ${shellQuote(target)}`);
    this.madeDirs.clear();
  }

  async close() {
    this.session.close();
  }
}
