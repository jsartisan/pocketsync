import { proxy, ref, useSnapshot, type Snapshot } from 'valtio';

import type { SyncOptions, SyncStatus } from '@/types/electron-api';
import { queryClient } from '@/shared/lib/query-client';
import { queryKeys } from '@/shared/model/query-keys';

export type SyncRun = {
  deviceId: string;
  /** What the user picked, so the estimate survives leaving the page. */
  romCount: number;
  totalBytes: number;
  // Swapped whole on every progress event, so it is kept as a ref rather than proxied.
  status: ReturnType<typeof ref<SyncStatus>>;
  error: string;
};

export type SyncRunSnapshot = Snapshot<SyncRun>;

type StartSyncInput = {
  deviceId: string;
  tagIds: string[];
  options: SyncOptions;
  romCount: number;
  totalBytes: number;
};

export const IDLE_SYNC_STATUS: SyncStatus = {
  phase: 'idle',
  totalFiles: 0,
  filesProcessed: 0,
  filesFailed: [],
  filesSkipped: [],
  progressPercent: 0,
};

const ACTIVE_PHASES = new Set<SyncStatus['phase']>(['preparing', 'copying', 'verifying']);

export const isSyncActive = (phase: SyncStatus['phase']) => ACTIVE_PHASES.has(phase);

// The main process runs one sync at a time, so the store holds at most one run.
// It lives outside the page so a sync keeps reporting while the user is elsewhere.
export const syncStore = proxy<{ run: SyncRun | null }>({ run: null });

const isAnySyncActive = () => !!syncStore.run && isSyncActive(syncStore.run.status.phase);

export const syncActions = {
  start: async ({ deviceId, tagIds, options, ...selection }: StartSyncInput) => {
    if (isAnySyncActive()) return;
    syncStore.run = {
      deviceId,
      ...selection,
      status: ref({ ...IDLE_SYNC_STATUS, phase: 'preparing' }),
      error: '',
    };
    const run = syncStore.run;
    const unsubscribe = window.sync.onProgress((status) => {
      run.status = ref(status);
    });

    try {
      run.status = ref(await window.sync.start(tagIds, deviceId, options));
    } catch (error) {
      run.error = (error as Error).message || 'An unknown error occurred';
      run.status = ref({ ...run.status, phase: 'error' });
    } finally {
      unsubscribe();
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices.saves(deviceId) });
    }
  },
  cancel: () => void window.sync.cancel(),
  /** Forgets a finished run, so the next visit to the device starts from tag selection. */
  dismissFinished: (deviceId: string) => {
    if (syncStore.run?.deviceId !== deviceId || isAnySyncActive()) return;
    syncStore.run = null;
  },
};

export const useDeviceSyncRun = (deviceId: string) => {
  const run = useSnapshot(syncStore).run;
  return run?.deviceId === deviceId ? run : null;
};

export const useIsAnySyncActive = () => {
  const run = useSnapshot(syncStore).run;
  return !!run && isSyncActive(run.status.phase);
};
