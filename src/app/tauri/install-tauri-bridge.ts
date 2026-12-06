import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { openUrl } from '@tauri-apps/plugin-opener';

import type { DeviceProfile } from '@romie/device-profiles';

import type { Device } from '@/types/device';
import type { ImportStatus, RomImportResult } from '@/types/electron-api';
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
    play: notPortedYet('Playing games'),
    install: notPortedYet('Installing emulators'),
  };

  window.ra = {
    getConfig: () => Promise.resolve(null),
    setConfig: notPortedYet('RetroAchievements'),
    removeConfig: notPortedYet('RetroAchievements'),
    getUserProfile: notPortedYet('RetroAchievements'),
    getGameInfoAndUserProgress: () => Promise.resolve(null),
  };
}
