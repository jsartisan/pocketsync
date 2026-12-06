import { useSyncExternalStore } from 'react';

let currentFile = '';
let unsubscribeIpc: (() => void) | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  unsubscribeIpc ??= window.rom.onImportProgress((status) => {
    currentFile = status.currentFile;
    emit();
  });
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    unsubscribeIpc?.();
    unsubscribeIpc = null;
  };
}

export function resetImportProgress() {
  currentFile = '';
  emit();
}

/** The file the main process is importing now, or '' before the first progress event of a scan. */
export const useImportProgressFile = () => useSyncExternalStore(subscribe, () => currentFile);
