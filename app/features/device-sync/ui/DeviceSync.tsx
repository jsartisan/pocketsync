import { useState } from 'react';
import { useMountEffect } from 'ui/hooks/useMountEffect';

import { TagSyncCard } from './TagSyncCard';
import { SyncResultsCard } from './SyncResultsCard';
import { SyncProgressCard } from './SyncProgressCard';
import { syncActions, useDeviceSyncRun } from '../model/sync-store';

export type DeviceSyncProps = {
  deviceId: string;
  isDeviceConnected: boolean;
  romBasePath?: string;
};

/** Picks tags and options, then follows the sync to the device until it ends. */
export function DeviceSync({ deviceId, isDeviceConnected, romBasePath }: DeviceSyncProps) {
  const run = useDeviceSyncRun(deviceId);
  const [showResults, setShowResults] = useState(false);

  // A run still going is kept across visits. One that ended is shown until the user leaves.
  useMountEffect(() => () => syncActions.dismissFinished(deviceId));

  const handleToggleResults = () => setShowResults((shown) => !shown);

  if (!run) {
    return (
      <TagSyncCard
        deviceId={deviceId}
        isDeviceConnected={isDeviceConnected}
        romBasePath={romBasePath}
      />
    );
  }

  return (
    <>
      <SyncProgressCard run={run} showResults={showResults} onToggleResults={handleToggleResults} />
      {showResults && run.status.phase === 'done' ? (
        <SyncResultsCard
          filesFailed={run.status.filesFailed}
          filesSkipped={run.status.filesSkipped}
        />
      ) : null}
    </>
  );
}
