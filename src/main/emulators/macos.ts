import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import logger from 'electron-log/main';

import type { LaunchCommand } from './launch';
import { serializeRetroArchConfig } from './launch';
import type { HostSpec } from './types';

const log = logger.scope('emulators');
const execFileAsync = promisify(execFile);

const exists = (target: string) =>
  fs.access(target).then(
    () => true,
    () => false
  );

export const isInstalled = (spec: HostSpec) => exists(spec.appPath);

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
