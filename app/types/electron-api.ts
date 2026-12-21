import { SyncError } from '@/errors';
import type { SaveSide, SavesReport } from '@/types/saves';
import type { DeviceProfile } from '@romie/device-profiles';
import type { SystemCode } from './system';
import type {
  AcceptButton,
  AddSystemFilesResult,
  EmulatorId,
  EmulatorInstallProgress,
  EmulatorsOverview,
  SetupStatus,
  SystemFiles,
} from './emulator';
import type { AppInstallProgress, AppStatus, PortStatus } from './app';
import type { Rom, RomDatabaseStats } from './rom';
import type { Device, StorageDevice, UsbPhone } from '@/types/device';
import { AppSettings, RetroAchievementsConfig } from './settings';
import type { MediaDownloadStatus, SteamGridDbKeySource } from './media';
import type { LastOrganize, OrganizePlan, OrganizeResult, OrganizeUndoResult } from './organize';

import type { UserProfile, GameInfoAndUserProgress } from '@retroachievements/api';

export type ApiResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: string;
      userMessage?: string;
    };

/** Why a scanned file was not imported. */
export type ImportFailureKind = 'duplicate' | 'archive' | 'unreadable' | 'other';

export type ImportFailure = {
  file: string;
  reason: string;
  kind: ImportFailureKind;
};

export type RomImportResult = {
  canceled: boolean;
  imported: Rom[];
  failed: ImportFailure[];
  totalProcessed: number;
};

/** What a rescan of the library folder changed. Duplicates are not counted as failures. */
export type LibraryRefreshResult = {
  added: number;
  removed: number;
  failed: ImportFailure[];
};

export interface ImportStatus {
  currentFile: string;
}

/** The library entry a patch added. */
export interface PatchedRom {
  id: string;
  displayName: string;
  filename: string;
}

export interface RomApi {
  list(): Promise<Rom[]>;
  remove(ids: string | string[], deleteFile?: boolean): Promise<void>;
  update(id: string, romUpdate: Partial<Rom>): Promise<void>;
  scan(): Promise<RomImportResult>;
  /** Asks for an IPS, BPS or UPS file and adds the patched game. `null` when the picker is closed. */
  patch(romId: string): Promise<ApiResult<PatchedRom | null>>;
  stats(): Promise<RomDatabaseStats>;
  /** Rescans the library folder: new files are added and games whose files are gone leave the library. */
  refresh(): Promise<LibraryRefreshResult>;
  onImportProgress(callback: (progress: ImportStatus) => void): () => void;
}

export interface DeckSetupStepResult {
  label: string;
  status: 'done' | 'skipped' | 'failed';
  detail?: string;
}

export interface DeviceMountStatus {
  accessible: boolean;
  freeSpace?: string;
  totalSpace?: string;
  freeBytes?: number;
  totalBytes?: number;
}

export interface DeviceApi {
  list(): Promise<Device[]>;
  listStorage(): Promise<StorageDevice[]>;
  listUsbPhones(): Promise<UsbPhone[]>;
  pickFolder(): Promise<StorageDevice | null>;
  setupSteamDeck(deviceId: string): Promise<ApiResult<DeckSetupStepResult[]>>;
  addGamesToSteam(deviceId: string): Promise<ApiResult<DeckSetupStepResult[]>>;
  listProfiles(): Promise<DeviceProfile[]>;
  create(data: Omit<Device, 'id' | 'createdAt' | 'updatedAt'>): Promise<Device>;
  update(id: string, deviceUpdate: Partial<Device>): Promise<Device>;
  remove(id: string): Promise<ApiResult<void>>;
  checkDeviceMount(deviceId: string): Promise<DeviceMountStatus>;
  uploadProfile(): Promise<ApiResult<DeviceProfile>>;
}

export interface MediaApi {
  /** Downloads missing covers, screenshots and title screens for the whole library. */
  download(): Promise<MediaDownloadStatus>;
  /** Downloads one ROM's missing media. True when the ROM ends up with a cover. */
  downloadRom(romId: string): Promise<boolean>;
  /** ROM IDs that have a cover on disk, mapped to the cover's modified time. */
  covers(): Promise<Record<string, number>>;
  /** Asks for the library's Emulation folder. Null when the dialog was cancelled. */
  chooseLibraryPath(): Promise<string | null>;
  /** Which SteamGridDB key downloads use. The key itself never leaves the main process. */
  steamGridDbKeySource(): Promise<SteamGridDbKeySource>;
  setSteamGridDbKey(apiKey: string): Promise<void>;
  removeSteamGridDbKey(): Promise<void>;
  onProgress(callback: (status: MediaDownloadStatus) => void): () => void;
}

/** Moves the library folder's files into the standard layout, with a preview and an undo. */
export interface OrganizeApi {
  /** Reads the library folder and returns what would move. Changes nothing. */
  plan(rename: boolean): Promise<OrganizePlan>;
  /** Carries out the plan the user confirmed, which must be the latest preview. */
  apply(planId: string): Promise<OrganizeResult>;
  /** Puts back every file the latest run moved. */
  undo(): Promise<OrganizeUndoResult>;
  last(): Promise<LastOrganize | null>;
  /** Why the library folder can't be organized on this device, or null when it can. */
  unavailableReason(): Promise<string | null>;
}

export interface SettingsApi {
  get(): Promise<AppSettings>;
  update(settingsUpdate: Partial<AppSettings>): Promise<AppSettings>;
}

export type DatabaseBackupDialogResult = {
  canceled: boolean;
};

export interface DatabaseApi {
  exportBackup(): Promise<ApiResult<DatabaseBackupDialogResult>>;
  importBackup(): Promise<ApiResult<DatabaseBackupDialogResult>>;
  reset(): Promise<ApiResult<void>>;
}

export interface DiagnosticsApi {
  exportLogs(): Promise<ApiResult<{ canceled: boolean }>>;
}

/** A launch that failed because the emulator for the ROM's system isn't installed. */
export type EmulatorMissing = {
  success: false;
  error: 'emulator-not-installed';
  userMessage: string;
  emulator: { id: EmulatorId; name: string };
};

export type PlayResult = ApiResult<void> | EmulatorMissing;

export interface EmulatorApi {
  /**
   * Launches the ROM in its emulator. Fails with a `userMessage` the renderer shows as is, and
   * names the emulator when it isn't installed.
   */
  play(romId: string): Promise<PlayResult>;
  /** Downloads the emulator's official build and installs it. Does nothing when it is installed. */
  install(emulatorId: EmulatorId): Promise<ApiResult<void>>;
  /** Replaces the installed emulator with its newest official build, or installs it when missing. */
  update(emulatorId: EmulatorId): Promise<ApiResult<void>>;
  /**
   * Installs the game on this device: its emulator when missing, then a copy of the game with its
   * BIOS, media and saves in the local library. Play uses the copy from then on.
   */
  installGame(romId: string): Promise<ApiResult<void>>;
  /**
   * Downloads the RetroArch core that plays the system, so its first game opens with no download.
   * Succeeds without a download off Android, where RetroArch fetches cores at launch.
   */
  installCore(system: SystemCode): Promise<ApiResult<void>>;
  /** Copies the keys and BIOS files an Android app reads from its own folder, such as Eden's. */
  giveSystemFiles(system: SystemCode): Promise<ApiResult<void>>;
  /** Free space for installed games, and which button confirms in ES-DE. */
  setupStatus(): Promise<SetupStatus>;
  /** Makes the button confirm in ES-DE. */
  setAcceptButton(button: AcceptButton): Promise<void>;
  /** Deletes the game's local copy, after its saves reach the library. The library's file stays. */
  removeGame(romId: string): Promise<ApiResult<void>>;
  /** IDs of the games installed on this device. */
  installedGames(): Promise<string[]>;
  /** The emulators the library's systems need here, and which are installed. */
  overview(): Promise<EmulatorsOverview>;
  /** Download progress while `install` runs. */
  onInstallProgress(callback: (progress: EmulatorInstallProgress) => void): () => void;
  /** The BIOS, keys and firmware the library's systems need, and which the library has. */
  systemFiles(): Promise<SystemFiles[]>;
  /** Asks for files and copies each into its place in the library's bios folder. `null` when cancelled. */
  addSystemFiles(): Promise<ApiResult<AddSystemFilesResult | null>>;
}

export interface AppsApi {
  /** The frontends, ports, drivers and PC game apps for this device, and which are installed. */
  overview(): Promise<AppStatus[]>;
  /** Downloads the app's newest release from GitHub and installs it. */
  install(appId: string): Promise<ApiResult<void>>;
  /** Every Android port in the Recompa catalog beyond the apps above. Empty off Android. */
  ports(): Promise<ApiResult<PortStatus[]>>;
  /** Installs a port from its author's release after checking the APK's SHA-256. */
  installPort(portId: string): Promise<ApiResult<void>>;
  /** Download progress while `install` or `installPort` runs. */
  onInstallProgress(callback: (progress: AppInstallProgress) => void): () => void;
}

export interface RetroAchievementsApi {
  setConfig(config: RetroAchievementsConfig): Promise<void>;
  getConfig(): Promise<RetroAchievementsConfig | null>;
  removeConfig(): Promise<void>;
  getUserProfile(): Promise<UserProfile>;
  getGameInfoAndUserProgress(romHash: string): Promise<GameInfoAndUserProgress | null>;
}

export interface SyncOptions {
  cleanDestination: boolean;
  verifyFiles: boolean;
  useCleanNames: boolean;
}

/**
 * Real-time status of a sync operation.
 *
 * All files are accounted for: totalFiles = processed + skipped + failed
 */
export interface SyncStatus {
  phase: 'idle' | 'preparing' | 'copying' | 'verifying' | 'done' | 'error';
  currentFile?: string;
  error?: SyncError;
  /** Total files selected for sync */
  totalFiles: number;
  /** Files successfully processed */
  filesProcessed: number;
  /** Progress as percentage (0-100) */
  progressPercent: number;
  /** Files skipped (unsupported format, already exists, etc.) */
  filesSkipped: SyncSkipReason[];
  /** Files that failed to copy or verify */
  filesFailed: SyncFailReason[];
  /** Saves and states synced both ways, when the device's profile names save folders */
  saves?: SavesReport;
  /** Media and gamelists given to ES-DE, when the device's profile runs it */
  esde?: EsdeReport;
  /** BIOS files copied into the device profile's BIOS folder, when it names one */
  bios?: BiosReport;
  /** .m3u files written for multi-disc games, when the selection had any */
  playlists?: PlaylistReport;
}

export interface PlaylistReport {
  written: number;
  /** The first playlist that couldn't be written */
  error?: string;
}

export interface BiosReport {
  copied: number;
  /** The first failure, such as a full card */
  error?: string;
}

export interface EsdeReport {
  mediaCopied: number;
  gamelistsWritten: number;
  /** The first failure, such as a gamelist that couldn't be read */
  error?: string;
}

export interface SyncWarning {
  rom: Rom;
  message: string;
}

export interface SyncFailReason {
  rom: Rom;
  error: SyncError;
}
export interface SyncSkipReason {
  rom: Rom;
  reason:
    | 'unsupported_system'
    | 'unsupported_format'
    | 'file_exists'
    | 'missing_system_mapping'
    | 'volume_unreachable';
  details: string;
}

export interface DarkModeApi {
  onChange: (callback: (value: boolean) => void) => () => void;
  value: () => Promise<boolean>;
  toggle: () => Promise<boolean>;
  system: () => Promise<void>;
}

export interface SyncApi {
  start(tagIds: string[], deviceId: string, options: SyncOptions): Promise<SyncStatus>;
  cancel(): Promise<void>;
  onProgress(callback: (progress: SyncStatus) => void): () => void;
}

export interface SavesApi {
  preview(deviceId: string): Promise<SavesReport>;
  sync(deviceId: string): Promise<SavesReport>;
  resolve(deviceId: string, key: string, keep: SaveSide): Promise<void>;
}

export interface UtilApi {
  openExternalLink: (url: string) => Promise<void>;
  /** Opens the folder that holds `path` in Finder, Explorer or the Linux file manager, with the item selected. */
  revealInFolder: (path: string) => Promise<void>;
}

export interface DriveApi {
  /** Calls back when a drive is plugged in or pulled out. Android never calls back. */
  onChange(callback: () => void): () => void;
}

export interface UpdateApi {
  onUpdateAvailable(callback: (version: string) => void): () => void;
  quitAndInstall(): Promise<void>;
}
