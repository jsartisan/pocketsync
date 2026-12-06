import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { Spinner } from 'ui/components/Spinner';
import { IconArrowsExchange } from '@tabler/icons-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

import type { SaveSide } from '@/types/saves';
import {
  useDeviceSavesQuery,
  useResolveSaveConflictMutation,
  useSyncSavesMutation,
} from '@/entities/device/hooks/useDeviceSaves';

import { SaveConflictRow } from './SaveConflictRow';
import { describePendingSaves, describeSyncedSaves } from '@/entities/device/lib/saves-summary';

export type DeviceSavesCardProps = {
  deviceId: string;
  isDeviceConnected: boolean;
};

/** Syncs saves and states both ways, and asks which copy to keep when both sides changed. */
export function DeviceSavesCard({ deviceId, isDeviceConnected }: DeviceSavesCardProps) {
  const preview = useDeviceSavesQuery(deviceId, isDeviceConnected);
  const syncSaves = useSyncSavesMutation(deviceId);
  const resolve = useResolveSaveConflictMutation(deviceId);

  const conflicts = preview.data?.conflicts ?? [];
  const status = !isDeviceConnected
    ? 'Connect the device to compare saves'
    : preview.error
      ? preview.error.message
      : preview.data
        ? describePendingSaves(preview.data)
        : 'Comparing saves…';

  const handleSync = () => syncSaves.mutate();
  const handleKeep = (key: string, keep: SaveSide) => {
    syncSaves.reset();
    resolve.mutate({ key, keep });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Saves and States</CardTitle>
        <CardDescription>
          Brings saves from the device into your library and sends library saves back. Every sync
          does this too. When a save changed on both sides, nothing is overwritten until you pick
          the copy to keep.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="self-start"
            isDisabled={!isDeviceConnected || syncSaves.isPending || !!preview.error}
            onPress={handleSync}
          >
            {syncSaves.isPending ? (
              <Spinner size="sm" />
            ) : (
              <Icon icon={IconArrowsExchange} size="sm" />
            )}
            Sync saves
          </Button>
          <span className="text-muted-foreground text-sm">{status}</span>
        </div>
        {syncSaves.data ? <p className="text-sm">{describeSyncedSaves(syncSaves.data)}</p> : null}
        {syncSaves.data?.failed.map((failure) => (
          <p key={failure.key} className="text-destructive text-sm">
            {failure.key}: {failure.message}
          </p>
        ))}
        {conflicts.length > 0 ? (
          <div className="flex flex-col divide-y">
            {conflicts.map((conflict) => (
              <SaveConflictRow
                key={conflict.key}
                conflict={conflict}
                isPending={resolve.isPending}
                onKeep={handleKeep}
              />
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
