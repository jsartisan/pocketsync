import { getCurrentWindow } from '@tauri-apps/api/window';
import { openUrl } from '@tauri-apps/plugin-opener';

import type { AppSettings } from '@/types/settings';

const notPortedYet = (name: string) => () =>
  Promise.reject(new Error(`${name} is not available in the Tauri build yet.`));

const noSubscription = () => () => undefined;

const isDark = async () => (await getCurrentWindow().theme()) === 'dark';

/**
 * The Tauri shell has no preload, so this puts the same `window.*` APIs in place before
 * the app renders. Data APIs return empty results until their Rust commands exist.
 */
export function installTauriBridge() {
  const appWindow = getCurrentWindow();
  let settings: AppSettings = { theme: 'system', style: 'default' };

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
    get: () => Promise.resolve(settings),
    update(next) {
      settings = { ...settings, ...next };
      return Promise.resolve(settings);
    },
  };

  window.rom = {
    list: () => Promise.resolve([]),
    stats: () =>
      Promise.resolve({ totalRoms: 0, totalSizeBytes: 0, systemCounts: {}, tagStats: {} }),
    remove: notPortedYet('Removing games'),
    update: notPortedYet('Editing games'),
    scan: notPortedYet('Importing games'),
    refresh: () => Promise.resolve(),
    onImportProgress: noSubscription,
  };

  window.device = {
    list: () => Promise.resolve([]),
    listStorage: () => Promise.resolve([]),
    pickFolder: notPortedYet('Choosing a folder'),
    setupSteamDeck: notPortedYet('Setting up the Steam Deck'),
    addGamesToSteam: notPortedYet('Adding games to Steam'),
    listProfiles: () => Promise.resolve([]),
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
