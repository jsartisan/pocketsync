import { safeStorage } from 'electron';
import logger from 'electron-log/main';
import { settingsQueries } from './settings';
import type { RetroAchievementsConfig } from '@/types/settings';

const log = logger.scope('db:integrations');

const RA_USERNAME_KEY = 'integration.retroachievements.username';
const RA_API_KEY = 'integration.retroachievements.apiKey';
const STEAMGRIDDB_API_KEY = 'integration.steamgriddb.apiKey';

export const integrationsQueries = {
  async getRetroAchievements(): Promise<RetroAchievementsConfig | null> {
    const username = settingsQueries.get(RA_USERNAME_KEY);
    if (!username) return null;
    const apiKey = await readSecret(RA_API_KEY);
    return apiKey ? { username, apiKey } : null;
  },

  /**
   * Saves the RetroAchievements credentials. The API key is never stored in
   * plain text: this throws if the OS secure storage isn't available.
   */
  async setRetroAchievements(config: RetroAchievementsConfig) {
    await storeSecret(RA_API_KEY, config.apiKey);
    settingsQueries.set(RA_USERNAME_KEY, config.username);
  },

  removeRetroAchievements() {
    settingsQueries.remove(RA_USERNAME_KEY);
    settingsQueries.remove(RA_API_KEY);
  },

  getSteamGridDbApiKey: () => readSecret(STEAMGRIDDB_API_KEY),

  /** Saves the SteamGridDB API key, encrypted. Throws if secure storage isn't available. */
  setSteamGridDbApiKey: (apiKey: string) => storeSecret(STEAMGRIDDB_API_KEY, apiKey),

  removeSteamGridDbApiKey() {
    settingsQueries.remove(STEAMGRIDDB_API_KEY);
  },
};

/** Decrypts a stored secret. Null when it is missing or can't be decrypted here. */
async function readSecret(settingKey: string): Promise<string | null> {
  const stored = settingsQueries.get(settingKey);
  if (!stored) return null;

  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    log.warn(`Secure storage not available, cannot decrypt ${settingKey}`);
    return null;
  }

  try {
    // Keys saved with the old sync `encryptString()` decrypt fine here.
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
      Buffer.from(stored, 'base64')
    );
    if (shouldReEncrypt) await reEncryptSecret(settingKey, result);
    return result;
  } catch (error) {
    log.error(`Failed to decrypt ${settingKey}:`, error);
    return null;
  }
}

/**
 * Unlike the old sync `isEncryptionAvailable()`, the async check reports true
 * on Linux's `basic_text` backend, which encrypts with a hard-coded password.
 * That's no better than plain text, so treat it as unavailable.
 */
async function isSecureStorageAvailable() {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) return false;
  return process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text';
}

/**
 * The OS key was rotated or upgraded, so store the secret again under the new one.
 * The old ciphertext still decrypts, so a failure here is logged and retried on
 * the next load rather than treated as a disconnect.
 */
async function reEncryptSecret(settingKey: string, value: string) {
  try {
    await encryptAndStore(settingKey, value);
    log.info(`Re-encrypted ${settingKey}`);
  } catch (error) {
    log.warn(`Failed to re-encrypt ${settingKey}:`, error);
  }
}

async function storeSecret(settingKey: string, value: string) {
  if (!(await isSecureStorageAvailable())) {
    log.error('Secure storage not available on this system');
    throw new Error(
      'Secure storage is not available. Please ensure your system supports encryption.'
    );
  }
  await encryptAndStore(settingKey, value);
}

async function encryptAndStore(settingKey: string, value: string) {
  const encrypted = await safeStorage.encryptStringAsync(value);
  settingsQueries.set(settingKey, encrypted.toString('base64'));
}
