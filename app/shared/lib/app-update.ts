import { useSyncExternalStore } from 'react';

let availableVersion: string | null = null;
const listeners = new Set<() => void>();

/** Records the version the auto-updater downloaded, so the toolbar can offer a restart. */
export function initAppUpdates() {
  window.update.onUpdateAvailable((version) => {
    availableVersion = version;
    for (const listener of listeners) listener();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useAvailableUpdate = () => useSyncExternalStore(subscribe, () => availableVersion);
