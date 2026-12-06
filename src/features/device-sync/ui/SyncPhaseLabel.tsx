import type { SyncStatus } from '@/types/electron-api';

export type SyncPhaseLabelProps = { status: SyncStatus };

export function SyncPhaseLabel({ status }: SyncPhaseLabelProps) {
  switch (status.phase) {
    case 'preparing':
      return <span>Preparing for sync...</span>;
    case 'copying':
      return <span className="truncate">Copying: {status.currentFile}</span>;
    case 'error':
      return <span>Oops, something went wrong</span>;
    case 'done':
      return <span>Sync complete!</span>;
    case 'idle':
    case 'verifying':
      return null;
  }
}
