import type { SystemCode } from '@/types/system';

export const ROM_REGIONS = [
  'USA',
  'Europe',
  'Japan',
  'World',
  'Asia',
  'Korea',
  'China',
  'Australia',
  'Brazil',
  'Canada',
] as const;

export type RomRegion = (typeof ROM_REGIONS)[number];

export interface Rom {
  id: string;
  system: SystemCode;
  displayName: string;
  region: RomRegion | 'Unknown';
  /** Full path to actual file on disk */
  filePath: string;
  /** Basename of actual file on disk (e.g., "Super Metroid.zip") */
  filename: string;
  /** ROM filename used for system detection (e.g., "Super Metroid.sfc") */
  romFilename: string;
  size: number;
  createdAt: Date;
  updatedAt: Date;
  /** MD5 hash of ROM content - primary deduplication method */
  md5: string;
  /** CRC32 of source file on disk (archive or raw ROM) - used for sync integrity verification */
  fileCrc32: string;
  /** RetroAchievements hash - required for game identification */
  ramd5: string | null;
  /** RetroAchievements verification status indicating if a ROM is eligible for achievements */
  verified: boolean;
  tags?: string[] | null;
  favorite?: boolean | null;
  notes?: string | null;
  /** Whether the file path exists on disk (computed at runtime, not stored) */
  filePathExists?: boolean;
  /** Whether the ROM's volume is disconnected (e.g. external drive not mounted) — file may be fine when reconnected (computed at runtime, not stored) */
  volumeDisconnected?: boolean;
  /** Number of achievements available in RetroAchievements (computed at runtime, not stored) */
  numAchievements?: number;

  /** @deprecated Use `createdAt` instead */
  importedAt?: number;
  /** @deprecated Use `updatedAt` instead */
  lastUpdated?: number;
  /** @deprecated Use `filename` now, will be removed in future version */
  originalFilename?: string;
  /** @deprecated Unused import source field, will be removed in future version */
  source?: 'import' | 'scan';
  /** @deprecated Unused hash field, will be removed in future version */
  crc32?: string;
  /** @deprecated Unused hash field, will be removed in future version */
  sha1?: string;
}

export interface TagStats {
  tag: string;
  romCount: number;
  totalSizeBytes: number;
}

export interface RomDatabaseStats {
  totalRoms: number;
  totalSizeBytes: number;
  systemCounts: Partial<Record<SystemCode, number>>;
  tagStats: Record<string, TagStats>;
}
