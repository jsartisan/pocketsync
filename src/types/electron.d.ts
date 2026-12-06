import type {
  RomApi,
  DeviceApi,
  SyncApi,
  DarkModeApi,
  UpdateApi,
  UtilApi,
  SettingsApi,
  DatabaseApi,
  DiagnosticsApi,
  RetroAchievementsApi,
  EmulatorApi,
} from './electron-api';

declare global {
  interface Window {
    rom: RomApi;
    device: DeviceApi;
    sync: SyncApi;
    settings: SettingsApi;
    db: DatabaseApi;
    diagnostics: DiagnosticsApi;
    ra: RetroAchievementsApi;
    emulator: EmulatorApi;
    darkMode: DarkModeApi;
    util: UtilApi;
    update: UpdateApi;
    crashReporting: { enabled: boolean };
  }
}
