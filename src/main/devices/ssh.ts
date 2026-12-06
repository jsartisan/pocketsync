import { createHash } from 'crypto';
import { Client, type ConnectConfig, type SFTPWrapper } from 'ssh2';

import type { RemoteDevice } from '@/types/device';

const READY_TIMEOUT_MS = 8000;

export type SshAddress = Pick<RemoteDevice, 'host' | 'port' | 'username'>;
export type ExecResult = { stdout: string; stderr: string; code: number };

export class HostKeyMismatchError extends Error {
  constructor(host: string) {
    super(`The SSH host key of ${host} changed since pairing.`);
  }
}

/** Single-quotes a value for a POSIX shell. */
export function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

export function hostKeyFingerprint(key: Buffer): string {
  return `SHA256:${createHash('sha256').update(key).digest('base64')}`;
}

/** One open SSH connection. Close it when done. */
export class SshSession {
  private sftpChannel: Promise<SFTPWrapper> | null = null;

  constructor(
    private readonly client: Client,
    readonly hostKey: string
  ) {}

  exec(command: string): Promise<ExecResult> {
    return new Promise((resolve, reject) => {
      this.client.exec(command, (error, stream) => {
        if (error) return reject(error);
        let stdout = '';
        let stderr = '';
        stream.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
        stream.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
        stream.on('close', (code: number | null) => resolve({ stdout, stderr, code: code ?? -1 }));
      });
    });
  }

  /** Runs a command and throws with its stderr when it exits non-zero. */
  async run(command: string): Promise<string> {
    const result = await this.exec(command);
    if (result.code !== 0) {
      throw new Error(result.stderr.trim() || `Command exited with code ${result.code}`);
    }
    return result.stdout;
  }

  sftp(): Promise<SFTPWrapper> {
    this.sftpChannel ??= new Promise((resolve, reject) => {
      this.client.sftp((error, sftp) => (error ? reject(error) : resolve(sftp)));
    });
    return this.sftpChannel;
  }

  close() {
    this.client.end();
  }
}

/**
 * Connects and records the host key. With `expectedHostKey`, refuses any other
 * key, so a sync never sends files to a machine that only claims the Deck's name.
 */
export function connect(
  address: SshAddress,
  auth: { password: string } | { privateKey: string },
  expectedHostKey?: string
): Promise<SshSession> {
  return new Promise((resolve, reject) => {
    const client = new Client();
    let seenHostKey = '';
    let mismatch = false;

    const config: ConnectConfig = {
      host: address.host,
      port: address.port,
      username: address.username,
      readyTimeout: READY_TIMEOUT_MS,
      ...auth,
      hostVerifier: (key: Buffer) => {
        seenHostKey = hostKeyFingerprint(key);
        mismatch = expectedHostKey !== undefined && seenHostKey !== expectedHostKey;
        return !mismatch;
      },
    };

    client
      .on('ready', () => resolve(new SshSession(client, seenHostKey)))
      .on('error', (error) => {
        reject(mismatch ? new HostKeyMismatchError(address.host) : error);
      })
      .connect(config);
  });
}
