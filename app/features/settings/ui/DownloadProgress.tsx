import { ProgressBar } from 'ui/components/ProgressBar';

import type { MediaDownloadStatus } from '@/types/media';

export type DownloadProgressProps = MediaDownloadStatus & {
  running: boolean;
};

export function DownloadProgress({
  total,
  processed,
  found,
  steam,
  running,
}: DownloadProgressProps) {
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
      {steam && !steam.error ? ` Steam art for ${steam.found}.` : null}
      {steam?.error ? <span className="text-destructive"> {steam.error}</span> : null}
      {!steam && found < total
        ? ' Add a SteamGridDB key to find covers for the rest, such as Switch games.'
        : null}
    </p>
  );
}
