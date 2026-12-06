import type { SystemCode } from '@/types/system';

export type AppTheme = 'light' | 'dark' | 'system';

export const LIBRARY_LAYOUTS = ['list', 'grid', 'details'] as const;

/** How the ROM browser lays out games: compact rows, cover tiles, or rows with columns. */
export type LibraryLayout = (typeof LIBRARY_LAYOUTS)[number];

export interface WindowBounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
}

export interface WindowState {
  bounds: WindowBounds;
  isMaximized: boolean;
}

export interface AppSettings {
  theme: AppTheme;
  windowState?: WindowState;
  systemOrder?: SystemCode[];
  libraryLayout?: LibraryLayout;
  /** Send crash and error reports to Sentry. Defaults to on; takes effect after restart. */
  crashReporting?: boolean;
}

export interface RetroAchievementsConfig {
  username: string;
  apiKey: string;
}

export interface AppIntegrations {
  retroachievements: RetroAchievementsConfig;
}
