/** Whose SteamGridDB key downloads use: the user's own, the one baked into the build, or none. */
export type SteamGridDbKeySource = 'user' | 'built-in' | 'none';

/** Progress of a cover download run. `missing` holds the IDs of ROMs no cover was found for. */
export interface MediaDownloadStatus {
  total: number;
  processed: number;
  found: number;
  missing: string[];
  /** Games that got any Steam art. Null when no SteamGridDB key is saved. */
  steam: { found: number; error?: string } | null;
  /** The first failure, such as a cover that couldn't be saved to the library drive. */
  error?: string;
}
