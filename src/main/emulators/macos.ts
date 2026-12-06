import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { constants as fsConstants, createWriteStream } from 'node:fs';
import { execFile, spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { promisify } from 'node:util';
import logger from 'electron-log/main';

import type { DmgInstall } from './install';
import type { LaunchCommand } from './launch';
import { expandHome, serializeRetroArchConfig } from './launch';
import type { HostSpec } from './types';

const log = logger.scope('emulators');
const execFileAsync = promisify(execFile);

const exists = (target: string) =>
  fs.access(target).then(
    () => true,
    () => false
  );

/** The first of the spec's app bundles present on disk, or `null`. */
export async function findInstalledApp(spec: HostSpec): Promise<string | null> {
  for (const appPath of spec.appPaths) {
    const resolved = expandHome(appPath, os.homedir());
    if (await exists(resolved)) return resolved;
  }
  return null;
}

/** The first destination whose folder Pocketsync can write to, creating `~/Applications` if needed. */
async function writableDestination(destinations: string[]): Promise<string> {
  for (const destination of destinations) {
    const dir = path.dirname(destination);
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.access(dir, fsConstants.W_OK);
      return destination;
    } catch {
      continue;
    }
  }
  throw new Error(
    `None of these folders is writable: ${destinations.map(path.dirname).join(', ')}`
  );
}

async function download(url: string, file: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Download failed with HTTP ${response.status}: ${url}`);
  }
  await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(file));
}

/**
 * Copies the app bundle out of the disk image into the first writable destination and returns
 * where it landed. Does nothing when any destination already holds the app.
 */
export async function installDmg(install: DmgInstall): Promise<string> {
  for (const destination of install.destinations) {
    if (await exists(destination)) return destination;
  }
  const destination = await writableDestination(install.destinations);

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pocketsync-install-'));
  const image = path.join(tempDir, path.basename(new URL(install.url).pathname));
  const mountPoint = path.join(tempDir, 'mount');
  let attached = false;
  try {
    log.info(`Downloading ${install.url}`);
    await download(install.url, image);
    await execFileAsync('/usr/bin/hdiutil', [
      'attach',
      '-nobrowse',
      '-readonly',
      '-noautoopen',
      '-mountpoint',
      mountPoint,
      image,
    ]);
    attached = true;
    log.info(`Copying ${install.bundleName} to ${destination}`);
    // Copy beside the destination, then rename, so a failed copy never looks like an installed app.
    const staging = `${destination}.partial`;
    await fs.rm(staging, { recursive: true, force: true });
    await execFileAsync('/usr/bin/ditto', [path.join(mountPoint, install.bundleName), staging]);
    await fs.rename(staging, destination);
  } finally {
    if (attached) {
      await execFileAsync('/usr/bin/hdiutil', ['detach', mountPoint, '-force']).catch((error) =>
        log.warn(`Could not detach ${mountPoint}`, error)
      );
    }
    await fs.rm(tempDir, { recursive: true, force: true });
  }

  if (!(await exists(destination))) {
    throw new Error(`Disk image did not contain ${install.bundleName}`);
  }
  return destination;
}

/** Downloads the core from the libretro buildbot unless RetroArch already has it. */
export async function ensureCore(core: LaunchCommand['core']): Promise<void> {
  if (await exists(core.file)) return;

  log.info(`Downloading core ${core.downloadUrl}`);
  const response = await fetch(core.downloadUrl);
  if (!response.ok) {
    throw new Error(`Core download failed with HTTP ${response.status}: ${core.downloadUrl}`);
  }

  const coresDir = path.dirname(core.file);
  await fs.mkdir(coresDir, { recursive: true });
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pocketsync-core-'));
  try {
    const zipPath = path.join(tempDir, path.basename(core.downloadUrl));
    await fs.writeFile(zipPath, Buffer.from(await response.arrayBuffer()));
    await execFileAsync('/usr/bin/ditto', ['-x', '-k', zipPath, coresDir]);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }

  if (!(await exists(core.file))) {
    throw new Error(`Core archive did not contain ${path.basename(core.file)}`);
  }
}

/** Writes the per-launch config, creates the save folders, and starts the emulator detached. */
export async function launch(command: LaunchCommand, appendConfigFile: string): Promise<void> {
  await fs.mkdir(path.dirname(appendConfigFile), { recursive: true });
  await fs.writeFile(appendConfigFile, serializeRetroArchConfig(command.appendConfig));
  await Promise.all(command.createDirs.map((dir) => fs.mkdir(dir, { recursive: true })));

  log.info(`Launching ${command.command} ${command.args.join(' ')}`);
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command.command, command.args, { detached: true, stdio: 'ignore' });
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
    child.once('error', reject);
  });
}
