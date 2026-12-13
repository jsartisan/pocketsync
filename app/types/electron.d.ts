import type {
  RomApi,
  DeviceApi,
  SyncApi,
  SavesApi,
  DarkModeApi,
  UpdateApi,
  DriveApi,
  UtilApi,
  SettingsApi,
  DatabaseApi,
  DiagnosticsApi,
  RetroAchievementsApi,
  MediaApi,
  OrganizeApi,
  EmulatorApi,
  AppsApi,
} from './electron-api';

declare global {
  interface Window {
    rom: RomApi;
    device: DeviceApi;
    sync: SyncApi;
    saves: SavesApi;
    settings: SettingsApi;
    db: DatabaseApi;
    diagnostics: DiagnosticsApi;
    ra: RetroAchievementsApi;
    media: MediaApi;
    organize: OrganizeApi;
    emulator: EmulatorApi;
    apps: AppsApi;
    darkMode: DarkModeApi;
    util: UtilApi;
    update: UpdateApi;
    drives: DriveApi;
    crashReporting: { enabled: boolean };
  }
}
