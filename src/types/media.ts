/** Progress of a cover download run. `missing` holds the IDs of ROMs no cover was found for. */
export interface MediaDownloadStatus {
  total: number;
  processed: number;
  found: number;
  missing: string[];
  /** Games that got any Steam art. Null when no SteamGridDB key is saved. */
  steam: { found: number; error?: string } | null;
}
