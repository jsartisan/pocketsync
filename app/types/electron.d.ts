import type {
  RomApi,
  DeviceApi,
  SyncApi,
  SavesApi,
  DarkModeApi,
  UpdateApi,
  UtilApi,
  SettingsApi,
  DatabaseApi,
  DiagnosticsApi,
  RetroAchievementsApi,
  MediaApi,
  OrganizeApi,
  EmulatorApi,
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
    darkMode: DarkModeApi;
    util: UtilApi;
    update: UpdateApi;
    crashReporting: { enabled: boolean };
  }
}
