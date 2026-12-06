const SIDEBAR_STORAGE_KEY = 'sidebar_state';

/**
 * The persisted open/collapsed state. Reads and writes are guarded because
 * localStorage throws in private-mode/blocked-storage browsers.
 */
export function readStoredOpen(): boolean | null {
  try {
    const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return stored === null ? null : stored === 'true';
  } catch {
    return null;
  }
}

export function writeStoredOpen(open: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(open));
  } catch {
    // Persistence is best-effort; the sidebar still works without it.
  }
}
