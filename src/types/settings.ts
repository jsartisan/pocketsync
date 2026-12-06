import type { SystemCode } from '@/types/system';

export type AppTheme = 'light' | 'dark' | 'system';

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
