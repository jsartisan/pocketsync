import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { openUrl } from '@tauri-apps/plugin-opener';

import type { DeviceProfile } from '@romie/device-profiles';

import type { Device, StorageDevice } from '@/types/device';
import type {
  ApiResult,
  DeckSetupStepResult,
  DeviceMountStatus,
  ImportStatus,
  RomImportResult,
  SyncStatus,
} from '@/types/electron-api';
import type { RomDatabaseStats, Rom } from '@/types/rom';
import type { AppSettings } from '@/types/settings';

type WireDates<T> = Omit<T, 'createdAt' | 'updatedAt'> & {
  createdAt: number | string;
  updatedAt: number | string;
};

const withDates = <T extends { createdAt: Date; updatedAt: Date }>(row: WireDates<T>) =>
  ({ ...row, createdAt: new Date(row.createdAt), updatedAt: new Date(row.updatedAt) }) as T;

const notPortedYet = (name: string) => () =>
  Promise.reject(new Error(`${name} is not available in the Tauri build yet.`));

const noSubscription = () => () => undefined;

/** Listens to a Rust event and returns the unsubscribe function synchronously. */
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

  window.crashReporting = { enabled: false };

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
    remove: (ids, deleteFile) =>
      invoke<void>('rom_remove', {
        ids: Array.isArray(ids) ? ids : [ids],
        deleteFile: deleteFile === true,
      }),
    update: (id, update) => invoke<void>('rom_update', { id, update }),
    scan: () => invoke<RomImportResult>('rom_scan'),
    // `rom_list` checks every file on each call, so there is no cached availability to clear.
    refresh: () => Promise.resolve(),
    onImportProgress(callback) {
      const unlisten = listen<ImportStatus>('rom:import-progress', ({ payload }) =>
        callback(payload)
      );
      return () => void unlisten.then((stop) => stop());
    },
  };

  window.device = {
    list: async () => (await invoke<WireDates<Device>[]>('device_list')).map(withDates<Device>),
    listStorage: () => invoke<StorageDevice[]>('device_list_storage'),
    pickFolder: () => invoke<StorageDevice | null>('device_pick_folder'),
    setupSteamDeck: (deviceId) =>
      invoke<ApiResult<DeckSetupStepResult[]>>('device_setup_steam_deck', { deviceId }),
    addGamesToSteam: (deviceId) =>
      invoke<ApiResult<DeckSetupStepResult[]>>('device_add_games_to_steam', { deviceId }),
    listProfiles: async () =>
      (await invoke<WireDates<DeviceProfile>[]>('device_list_profiles')).map(
        withDates<DeviceProfile>
      ),
    create: async (data) =>
      withDates<Device>(await invoke<WireDates<Device>>('device_create', { data })),
    update: (id, update) => invoke<Device>('device_update', { id, update }),
    remove: (id) => invoke<ApiResult<void>>('device_remove', { id }),
    checkDeviceMount: (deviceId) => invoke<DeviceMountStatus>('device_check_mount', { deviceId }),
    uploadProfile: async () => {
      const result =
        await invoke<ApiResult<WireDates<DeviceProfile> | null>>('device_upload_profile');
      if (!result.success || !result.data) return result as ApiResult<DeviceProfile>;
      return { success: true, data: withDates<DeviceProfile>(result.data) };
    },
  };

  window.sync = {
    start: (tagIds, deviceId, options) =>
      invoke<SyncStatus>('sync_start', { tagIds, deviceId, options }).catch((message) => {
        throw new Error(String(message));
      }),
    cancel: () => invoke('sync_cancel'),
    onProgress: (callback) => subscribe<SyncStatus>('sync:progress', callback),
  };

  window.db = {
    exportBackup: notPortedYet('Backups'),
    importBackup: notPortedYet('Backups'),
    reset: notPortedYet('Resetting the library'),
  };

  window.diagnostics = {
    exportLogs: notPortedYet('Exporting logs'),
  };

  window.media = {
    download: notPortedYet('Downloading covers'),
    covers: () => Promise.resolve({}),
    chooseLibraryPath: notPortedYet('Choosing the library folder'),
    steamGridDbKeySource: () => Promise.resolve('none'),
    setSteamGridDbKey: notPortedYet('SteamGridDB keys'),
    removeSteamGridDbKey: notPortedYet('SteamGridDB keys'),
    onProgress: noSubscription,
  };

  window.emulator = {
    play: (romId) => invoke<ApiResult<void>>('emulator_play', { romId }),
    install: (emulatorId) => invoke<ApiResult<void>>('emulator_install', { emulatorId }),
  };

  window.ra = {
    getConfig: () => Promise.resolve(null),
    setConfig: notPortedYet('RetroAchievements'),
    removeConfig: notPortedYet('RetroAchievements'),
    getUserProfile: notPortedYet('RetroAchievements'),
    getGameInfoAndUserProgress: () => Promise.resolve(null),
  };
}
