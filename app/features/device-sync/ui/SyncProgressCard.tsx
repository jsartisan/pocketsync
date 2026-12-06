import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconCheck, IconX } from '@tabler/icons-react';
import { ProgressBar } from 'ui/components/ProgressBar';
import { ConfirmDialog } from 'ui/components/ConfirmDialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

import { SyncPhaseLabel } from './SyncPhaseLabel';
import { summarizeSync } from '../lib/sync-summary';
import { estimateSyncTime, formatFileSize } from '../lib/sync-estimate';
import { syncActions, type SyncRunSnapshot } from '../model/sync-store';

export type SyncProgressCardProps = {
  run: SyncRunSnapshot;
  showResults: boolean;
  onToggleResults: () => void;
};

export function SyncProgressCard({ run, showResults, onToggleResults }: SyncProgressCardProps) {
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const { status, error } = run;
  const isDone = status.phase === 'done';
  const hasProblems = status.filesFailed.length > 0 || status.filesSkipped.length > 0;

  const handleAskCancel = () => setConfirmCancelOpen(true);
  const handleConfirmCancel = () => {
    setConfirmCancelOpen(false);
    syncActions.cancel();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isDone ? '🎉' : 'Syncing...'}</CardTitle>
        {isDone ? null : (
          <CardDescription>
            Syncing {run.romCount} ROMs ({formatFileSize(run.totalBytes)}) should take approximately{' '}
            {estimateSyncTime(run.totalBytes)}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div className="flex min-h-8 items-center gap-2">
          <div className="flex flex-1 items-center gap-2 truncate">
            <SyncPhaseLabel status={status} />
            {isDone && hasProblems ? (
              <Button variant="ghost" size="xs" onPress={onToggleResults}>
                {showResults ? 'Hide results' : 'Show results'}
              </Button>
            ) : null}
          </div>
          {error ? (
            <Icon icon={IconX} size="sm" className="text-destructive" />
          ) : isDone ? (
            <Icon icon={IconCheck} size="sm" className="text-success" />
          ) : (
            <Button variant="ghost" size="icon-sm" aria-label="Cancel" onPress={handleAskCancel}>
              <Icon icon={IconX} size="sm" />
            </Button>
          )}
        </div>
        <ProgressBar
          aria-label="Sync progress"
          layout="inline"
          isIndeterminate={status.phase === 'preparing'}
          value={status.progressPercent}
        />
        <div className="text-muted-foreground mt-1 text-sm">
          {error ? (
            <p className="text-destructive">
              Sync hit a snag. Don't worry, your ROMs are safe - give it another shot?
            </p>
          ) : status.phase === 'preparing' ? (
            <p>Preparing files...</p>
          ) : status.phase === 'copying' ? (
            <p>
              {status.filesProcessed} of {status.totalFiles} files
            </p>
          ) : isDone ? (
            <ul className="mt-1 flex flex-col gap-1">
              {summarizeSync(status).map((message) => (
                <li key={message.text} className="flex items-center gap-2">
                  {message.icon ? <Icon icon={message.icon} size="xs" /> : null}
                  {message.text}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </CardContent>
      <ConfirmDialog
        isOpen={confirmCancelOpen}
        onOpenChange={setConfirmCancelOpen}
        onConfirm={handleConfirmCancel}
        title="Cancel sync?"
        description="Files already copied will remain on your device, but the sync won't complete. You'll need to start over to sync the remaining ROMs."
        cancelLabel="Keep syncing"
        confirmLabel="Cancel sync"
      />
    </Card>
  );
}
