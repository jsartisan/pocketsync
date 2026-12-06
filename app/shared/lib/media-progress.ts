import { useSyncExternalStore } from 'react';

import type { MediaDownloadStatus } from '@/types/media';

import { queryClient } from './query-client';
import { queryKeys } from '../model/query-keys';

let status: MediaDownloadStatus | null = null;
let lastFound = 0;
const listeners = new Set<() => void>();

/** Tracks the running cover download and refreshes covers as they land, so the grid fills in live. */
export function initMediaProgress() {
  window.media.onProgress((next) => {
    status = next;
    if (next.found !== lastFound || next.processed === next.total) {
      lastFound = next.found;
      void queryClient.invalidateQueries({ queryKey: queryKeys.media.covers() });
    }
    for (const listener of listeners) listener();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useMediaDownloadStatus = () => useSyncExternalStore(subscribe, () => status);
