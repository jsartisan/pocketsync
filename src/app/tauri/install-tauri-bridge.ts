import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { openUrl } from '@tauri-apps/plugin-opener';

import type { DeviceProfile } from '@romie/device-profiles';

import { setMediaOrigin } from '@/shared/lib/media-url';
import type { Device } from '@/types/device';
import type { ApiResult, DatabaseBackupDialogResult } from '@/types/electron-api';
import type { MediaDownloadStatus, SteamGridDbKeySource } from '@/types/media';
import type { RomDatabaseStats, Rom } from '@/types/rom';
import type { AppSettings, RetroAchievementsConfig } from '@/types/settings';

type WireDates<T> = Omit<T, 'createdAt' | 'updatedAt'> & {
  createdAt: number | string;
  updatedAt: number | string;
};

const withDates = <T extends { createdAt: Date; updatedAt: Date }>(row: WireDates<T>) =>
  ({ ...row, createdAt: new Date(row.createdAt), updatedAt: new Date(row.updatedAt) }) as T;

const notPortedYet = (name: string) => () =>
  Promise.reject(new Error(`${name} is not available in the Tauri build yet.`));

const noSubscription = () => () => undefined;

/** Wraps a command in the `ApiResult` shape Electron's handlers return. */
async function apiResult<T>(command: Promise<T>, userMessage: string): Promise<ApiResult<T>> {
  try {
    return { success: true, data: await command };
  } catch (error) {
    return { success: false, error: String(error), userMessage };
  }
}

/** Subscribes to a Rust event and hands back an unsubscribe function synchronously. */
function subscribe<T>(event: string, callback: (payload: T) => void) {
  const unlisten = listen<T>(event, ({ payload }) => callback(payload));
  return () => void unlisten.then((stop) => stop());
}

const isDark = async () => (await getCurrentWindow().theme()) === 'dark';

/**
 * The Tauri shell has no preload, so this puts the same `window.*` APIs in place before
 * the app renders. APIs whose Rust commands don't exist yet return empty results or reject.
 */
export function installTauriBridge() {
  const appWindow = getCurrentWindow();

  // Rust's initialization script sets window.crashReporting from the setting before this runs.
  window.crashReporting ??= { enabled: false };
  setMediaOrigin(convertFileSrc('', 'pocketsync-media'));

  window.util = {
    openExternalLink: (url) => openUrl(url),
  };

  window.darkMode = {
    value: isDark,
    async toggle() {
      const dark = !(await isDark());
      await appWindow.setTheme(dark ? 'dark' : 'light');
      return dark;
    },
    system: () => appWindow.setTheme(null),
    onChange(callback) {
      const unlisten = appWindow.onThemeChanged(({ payload }) => callback(payload === 'dark'));
      return () => void unlisten.then((stop) => stop());
    },
  };

  window.update = {
    onUpdateAvailable: noSubscription,
    quitAndInstall: notPortedYet('Updating'),
  };

  window.settings = {
    get: () => invoke<AppSettings>('settings_get'),
    update: (update) => invoke<AppSettings>('settings_update', { update }),
  };

  window.rom = {
    list: async () => (await invoke<WireDates<Rom>[]>('rom_list')).map(withDates<Rom>),
    stats: () => invoke<RomDatabaseStats>('rom_stats'),
    remove: notPortedYet('Removing games'),
    update: notPortedYet('Editing games'),
    scan: notPortedYet('Importing games'),
    refresh: () => Promise.resolve(),
    onImportProgress: noSubscription,
  };

  window.device = {
    list: async () => (await invoke<WireDates<Device>[]>('device_list')).map(withDates<Device>),
    listStorage: () => Promise.resolve([]),
    pickFolder: notPortedYet('Choosing a folder'),
    setupSteamDeck: notPortedYet('Setting up the Steam Deck'),
    addGamesToSteam: notPortedYet('Adding games to Steam'),
    listProfiles: async () =>
      (await invoke<WireDates<DeviceProfile>[]>('device_list_profiles')).map(
        withDates<DeviceProfile>
      ),
    create: notPortedYet('Adding devices'),
    update: notPortedYet('Editing devices'),
    remove: notPortedYet('Removing devices'),
    checkDeviceMount: () => Promise.resolve({ accessible: false }),
    uploadProfile: notPortedYet('Uploading profiles'),
  };

  window.sync = {
    start: notPortedYet('Syncing'),
    cancel: () => Promise.resolve(),
    onProgress: noSubscription,
  };

  window.db = {
    exportBackup: () =>
      apiResult(
        invoke<DatabaseBackupDialogResult>('db_export_backup'),
        'Failed to export database backup.'
      ),
    importBackup: () =>
      apiResult(
        invoke<DatabaseBackupDialogResult>('db_import_backup'),
        'Failed to restore database from backup zip.'
      ),
    reset: () => apiResult(invoke<void>('db_reset'), 'Failed to reset database.'),
  };

  window.diagnostics = {
    exportLogs: () =>
      apiResult(invoke<{ canceled: boolean }>('diagnostics_export_logs'), 'Failed to export logs.'),
  };

  window.media = {
    download: () => invoke<MediaDownloadStatus>('media_download'),
    covers: () => invoke<Record<string, number>>('media_covers'),
    chooseLibraryPath: () => invoke<string | null>('media_choose_library_path'),
    steamGridDbKeySource: () => invoke<SteamGridDbKeySource>('media_steam_grid_db_key_source'),
    setSteamGridDbKey: (apiKey) => invoke<void>('media_set_steam_grid_db_key', { apiKey }),
    removeSteamGridDbKey: () => invoke<void>('media_remove_steam_grid_db_key'),
    onProgress: (callback) => subscribe<MediaDownloadStatus>('media:progress', callback),
  };

  window.emulator = {
    play: notPortedYet('Playing games'),
    install: notPortedYet('Installing emulators'),
  };

  window.ra = {
    getConfig: () => invoke<RetroAchievementsConfig | null>('ra_get_config'),
    setConfig: (config) => invoke<void>('ra_set_config', { config }),
    removeConfig: () => invoke<void>('ra_remove_config'),
    getUserProfile: () => invoke('ra_get_user_profile'),
    getGameInfoAndUserProgress: (romHash) =>
      invoke('ra_get_game_info_and_user_progress', { romHash }),
  };
}
