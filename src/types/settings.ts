import type { SystemCode } from '@/types/system';

export type AppTheme = 'light' | 'dark' | 'system';

export const LIBRARY_LAYOUTS = ['list', 'grid', 'details'] as const;

/** How the ROM browser lays out games: compact rows, cover tiles, or rows with columns. */
export type LibraryLayout = (typeof LIBRARY_LAYOUTS)[number];

export const isLibraryLayout = (value: unknown): value is LibraryLayout =>
  LIBRARY_LAYOUTS.some((id) => id === value);

export const APP_STYLE_IDS = [
  'default',
  'pixel',
  'flat',
  'crt',
  'synthwave',
  'lcd',
  'deck',
  'neon-split',
  'wave',
] as const;

/** The look of the app. `default` is the ui kit as Piccaso ships it; the rest are themes.css. */
export type AppStyle = (typeof APP_STYLE_IDS)[number];

export const isAppStyle = (value: unknown): value is AppStyle =>
  APP_STYLE_IDS.some((id) => id === value);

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
  style: AppStyle;
  windowState?: WindowState;
  systemOrder?: SystemCode[];
  libraryLayout?: LibraryLayout;
  /** The master library's Emulation folder. Media is stored under `<libraryPath>/media`. */
  libraryPath?: string;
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
