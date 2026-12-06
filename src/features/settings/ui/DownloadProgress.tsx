import { ProgressBar } from 'ui/components/ProgressBar';

import type { MediaDownloadStatus } from '@/types/media';

export type DownloadProgressProps = MediaDownloadStatus & {
  running: boolean;
};

export function DownloadProgress({ total, processed, found, running }: DownloadProgressProps) {
  if (running) {
    return (
      <ProgressBar
        layout="inline"
        aria-label="Downloading covers"
        value={processed}
        maxValue={Math.max(total, 1)}
        valueLabel={`${processed} of ${total}`}
      />
    );
  }
  return (
    <p className="text-muted-foreground text-sm">
      Found covers for {found} of {total} games.
    </p>
  );
}
