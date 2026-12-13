import { queryClient } from './query-client';

/**
 * Reads everything again when a drive is plugged in or pulled out, so games on the library drive
 * light up and the unplugged banner goes the moment the drive mounts. Screens not on show read
 * again when they open.
 */
export function initDriveChanges() {
  window.drives.onChange(() => void queryClient.invalidateQueries());
}
