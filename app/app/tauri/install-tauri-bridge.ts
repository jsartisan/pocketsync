import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { openUrl, revealItemInDir } from '@tauri-apps/plugin-opener';

import type { DeviceProfile } from '@romie/device-profiles';

import { setMediaOrigin } from '@/shared/lib/media-url';
import type { Device, StorageDevice, UsbPhone } from '@/types/device';
import type {
  ApiResult,
  DatabaseBackupDialogResult,
  DarkModeApi,
  DeckSetupStepResult,
  DeviceMountStatus,
  ImportStatus,
  PatchedRom,
  PlayResult,
  RomImportResult,
  LibraryRefreshResult,
  SyncStatus,
} from '@/types/electron-api';
import type { AppInstallProgress, AppStatus, PortStatus } from '@/types/app';
import type { MediaDownloadStatus, SteamGridDbKeySource } from '@/types/media';
import type {
  LastOrganize,
  OrganizePlan,
  OrganizeResult,
  OrganizeUndoResult,
} from '@/types/organize';
import type {
  AddSystemFilesResult,
  EmulatorInstallProgress,
  EmulatorsOverview,
  SetupStatus,
  SystemFiles,
} from '@/types/emulator';
import type { RomDatabaseStats, Rom } from '@/types/rom';
import type { SavesReport } from '@/types/saves';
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

/** Wraps a command in the `ApiResult` shape the renderer expects from these APIs. */
async function apiResult<T>(command: Promise<T>, userMessage: string): Promise<ApiResult<T>> {
  try {
    return { success: true, data: await command };
  } catch (error) {
    return { success: false, error: String(error), userMessage };
  }
}

/** Tauri rejects with the command's error string; the renderer reads `error.message`. */
const rejectWithError = (message: unknown): never => {
  throw new Error(String(message));
};

/** Subscribes to a Rust event and hands back an unsubscribe function synchronously. */
function subscribe<T>(event: string, callback: (payload: T) => void) {
  const unlisten = listen<T>(event, ({ payload }) => callback(payload));
  return () => void unlisten.then((stop) => stop());
}

const isDark = async () => (await getCurrentWindow().theme()) === 'dark';

function darkModeApi(): DarkModeApi {
  const appWindow = getCurrentWindow();
  return {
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
}

/**
 * The Tauri shell has no preload, so this puts the same `window.*` APIs in place before
 * the app renders. APIs whose Rust commands don't exist yet return empty results or reject.
 */
export function installTauriBridge() {
  // Rust's initialization script sets window.crashReporting from the setting before this runs.
  window.crashReporting ??= { enabled: false };
  setMediaOrigin(convertFileSrc('', 'pocketsync-media'));

  window.util = {
    openExternalLink: (url) => openUrl(url),
    revealInFolder: (path) => revealItemInDir(path),
  };

  window.darkMode = darkModeApi();

  window.drives = {
    onChange: (callback) => subscribe('drives:changed', callback),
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
    patch: (romId) => invoke<ApiResult<PatchedRom | null>>('rom_patch', { romId }),
    refresh: () => invoke<LibraryRefreshResult>('rom_refresh'),
    onImportProgress: (callback) => subscribe<ImportStatus>('rom:import-progress', callback),
  };

  window.device = {
    list: async () => (await invoke<WireDates<Device>[]>('device_list')).map(withDates<Device>),
    listStorage: () => invoke<StorageDevice[]>('device_list_storage'),
    listUsbPhones: () => invoke<UsbPhone[]>('device_list_usb_phones'),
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

  window.saves = {
    preview: (deviceId) =>
      invoke<SavesReport>('saves_preview', { deviceId }).catch(rejectWithError),
    sync: (deviceId) => invoke<SavesReport>('saves_sync', { deviceId }).catch(rejectWithError),
    resolve: (deviceId, key, keep) =>
      invoke<void>('saves_resolve', { deviceId, key, keep }).catch(rejectWithError),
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
    downloadRom: (romId) => invoke<boolean>('media_download_rom', { romId }),
    covers: () => invoke<Record<string, number>>('media_covers'),
    chooseLibraryPath: () => invoke<string | null>('media_choose_library_path'),
    steamGridDbKeySource: () => invoke<SteamGridDbKeySource>('media_steam_grid_db_key_source'),
    setSteamGridDbKey: (apiKey) => invoke<void>('media_set_steam_grid_db_key', { apiKey }),
    removeSteamGridDbKey: () => invoke<void>('media_remove_steam_grid_db_key'),
    onProgress: (callback) => subscribe<MediaDownloadStatus>('media:progress', callback),
  };

  window.organize = {
    plan: (rename) => invoke<OrganizePlan>('organize_plan', { rename }),
    apply: (planId) => invoke<OrganizeResult>('organize_apply', { planId }),
    undo: () => invoke<OrganizeUndoResult>('organize_undo'),
    last: () => invoke<LastOrganize | null>('organize_last'),
    unavailableReason: () => invoke<string | null>('organize_unavailable_reason'),
  };

  window.emulator = {
    play: (romId) => invoke<PlayResult>('emulator_play', { romId }),
    install: (emulatorId) => invoke<ApiResult<void>>('emulator_install', { emulatorId }),
    update: (emulatorId) => invoke<ApiResult<void>>('emulator_update', { emulatorId }),
    installGame: (romId) => invoke<ApiResult<void>>('install_game', { romId }),
    installCore: (system) => invoke<ApiResult<void>>('emulator_install_core', { system }),
    giveSystemFiles: (system) => invoke<ApiResult<void>>('emulator_give_system_files', { system }),
    setupStatus: () => invoke<SetupStatus>('setup_status'),
    setAcceptButton: (button) => invoke<void>('setup_set_accept_button', { button }),
    removeGame: (romId) => invoke<ApiResult<void>>('install_remove', { romId }),
    installedGames: () => invoke<string[]>('install_list'),
    overview: () => invoke<EmulatorsOverview>('emulator_overview'),
    onInstallProgress: (callback) =>
      subscribe<EmulatorInstallProgress>('emulator:install-progress', callback),
    systemFiles: () => invoke<SystemFiles[]>('system_files_status'),
    addSystemFiles: () => invoke<ApiResult<AddSystemFilesResult | null>>('system_files_add'),
  };

  window.apps = {
    overview: () => invoke<AppStatus[]>('apps_overview'),
    install: (appId) => invoke<ApiResult<void>>('app_install', { appId }),
    ports: () => invoke<ApiResult<PortStatus[]>>('ports_overview'),
    installPort: (portId) => invoke<ApiResult<void>>('port_install', { portId }),
    onInstallProgress: (callback) =>
      subscribe<AppInstallProgress>('app:install-progress', callback),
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
