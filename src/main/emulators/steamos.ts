import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import yauzl from 'yauzl';
import logger from 'electron-log/main';

import type { DeckSetupStepResult } from '@/types/electron-api';
import type { SetupStep } from './steamos/plan';

const log = logger.scope('emulators:steamos');
const execFileAsync = promisify(execFile);

/** Every side effect the Deck setup needs, so the plan and runner stay testable and portable. */
export interface SetupHost {
  exec(command: string, args: string[]): Promise<void>;
  readFile(file: string): Promise<Buffer | null>;
  writeFile(file: string, data: Buffer | string, executable?: boolean): Promise<void>;
  download(url: string): Promise<Buffer>;
  unzip(zip: Buffer, dir: string): Promise<void>;
}

const md5 = (data: Buffer) => createHash('md5').update(data).digest('hex');

async function runStep(step: SetupStep, host: SetupHost): Promise<DeckSetupStepResult['status']> {
  switch (step.kind) {
    case 'run':
      await host.exec(step.command, step.args);
      return 'done';
    case 'download': {
      const current = await host.readFile(step.dest);
      if (current && step.md5 && md5(current) === step.md5) return 'skipped';
      const data = await host.download(step.url);
      if (step.md5 && md5(data) !== step.md5) throw new Error('Download checksum did not match.');
      await host.writeFile(step.dest, data, step.executable);
      return 'done';
    }
    case 'download-zip': {
      if (await host.readFile(path.join(step.dir, step.expect))) return 'skipped';
      await host.unzip(await host.download(step.url), step.dir);
      if (!(await host.readFile(path.join(step.dir, step.expect)))) {
        throw new Error(`The archive had no ${step.expect}.`);
      }
      return 'done';
    }
    case 'edit-bytes': {
      const current = await host.readFile(step.file);
      const next = step.apply(current);
      if (current?.equals(next)) return 'skipped';
      await host.writeFile(step.file, next);
      return 'done';
    }
    case 'copy': {
      let copied = 0;
      for (const { from, to } of step.files) {
        const data = await host.readFile(from);
        if (!data) throw new Error(`Missing ${from}`);
        if ((await host.readFile(to))?.equals(data)) continue;
        await host.writeFile(to, data);
        copied++;
      }
      return copied ? 'done' : 'skipped';
    }
    case 'edit': {
      const current = (await host.readFile(step.file))?.toString('utf8') ?? null;
      const next = step.apply(current);
      if (next === current) return 'skipped';
      await host.writeFile(step.file, next);
      return 'done';
    }
  }
}

/** Runs every step and reports each, so one failed core doesn't stop the rest. */
export async function runDeckSetup(
  steps: SetupStep[],
  host: SetupHost
): Promise<DeckSetupStepResult[]> {
  const results: DeckSetupStepResult[] = [];
  for (const step of steps) {
    try {
      results.push({ label: step.label, status: await runStep(step, host) });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      log.error(`${step.label} failed: ${detail}`);
      results.push({ label: step.label, status: 'failed', detail });
    }
  }
  return results;
}

export const nodeSetupHost: SetupHost = {
  async exec(command, args) {
    log.info(`Running ${command} ${args.join(' ')}`);
    await execFileAsync(command, args, { maxBuffer: 16 * 1024 * 1024 });
  },
  async readFile(file) {
    return fs.readFile(file).catch(() => null);
  },
  async writeFile(file, data, executable) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, data, executable ? { mode: 0o755 } : undefined);
    if (executable) await fs.chmod(file, 0o755);
  },
  async download(url) {
    log.info(`Downloading ${url}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Download failed with HTTP ${response.status}: ${url}`);
    return Buffer.from(await response.arrayBuffer());
  },
  unzip(zip, dir) {
    return new Promise((resolve, reject) => {
      yauzl.fromBuffer(zip, { lazyEntries: true }, (openError, archive) => {
        if (openError) return reject(openError);
        archive.on('error', reject);
        archive.on('end', resolve);
        archive.on('entry', (entry: yauzl.Entry) => {
          const target = path.join(dir, path.basename(entry.fileName));
          if (entry.fileName.endsWith('/')) return archive.readEntry();
          archive.openReadStream(entry, (streamError, stream) => {
            if (streamError) return reject(streamError);
            const chunks: Buffer[] = [];
            stream.on('data', (chunk: Buffer) => chunks.push(chunk));
            stream.on('end', () => {
              nodeSetupHost
                .writeFile(target, Buffer.concat(chunks))
                .then(() => archive.readEntry(), reject);
            });
          });
        });
        archive.readEntry();
      });
    });
  },
};
