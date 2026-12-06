import type { SystemCode } from '@/types/system';
import type { AchievementFilter, AvailabilityFilter } from '@/utils/romFilters';
import type { RomRegion } from '@/types/rom';

export type AppTheme = 'light' | 'dark' | 'system';

export const LIBRARY_LAYOUTS = ['list', 'grid', 'details'] as const;

/** How the ROM browser lays out games: compact rows, cover tiles, or rows with columns. */
export type LibraryLayout = (typeof LIBRARY_LAYOUTS)[number];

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

/** Languages a copy of a game can be preferred by, as No-Intro tags them, or `any`. */
export const PREFERRED_LANGUAGES = [
  'any',
  'En',
  'Ja',
  'Fr',
  'De',
  'Es',
  'It',
  'Pt',
  'Nl',
  'Sv',
  'Ko',
  'Zh',
] as const;

export type PreferredLanguage = (typeof PREFERRED_LANGUAGES)[number];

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

/** The library filter chips a smart collection saves. Search text is not saved. */
export type CollectionFilters = {
  systems: SystemCode[];
  regions: string[];
  achievements: NonNullable<AchievementFilter>[];
  availability: NonNullable<AvailabilityFilter>[];
};

/** A saved set of library filters that lists whatever games match it now. */
export type SmartCollection = {
  id: string;
  name: string;
  filters: CollectionFilters;
};

export interface AppSettings {
  theme: AppTheme;
  style: AppStyle;
  windowState?: WindowState;
  systemOrder?: SystemCode[];
  libraryLayout?: LibraryLayout;
  /** The ROM lists show only favorites. */
  favoritesOnly?: boolean;
  /** The master library's Emulation folder. Media is stored under `<libraryPath>/media`. */
  libraryPath?: string;
  /** Send crash and error reports to Sentry. Defaults to on; takes effect after restart. */
  crashReporting?: boolean;
  /** Saved filters shown under Collections in the sidebar. */
  smartCollections?: SmartCollection[];
  /** The region kept when a game has several copies. Defaults to USA. */
  preferredRegion?: RomRegion;
  /** The language kept when a game has several copies. Defaults to English. */
  preferredLanguage?: PreferredLanguage;
}

export interface RetroAchievementsConfig {
  username: string;
  apiKey: string;
}
