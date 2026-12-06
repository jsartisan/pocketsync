import { Badge } from 'ui/components/Badge';
import { RadioCard } from 'ui/components/RadioCardGroup';
import { Alert, AlertDescription } from 'ui/components/Alert';

import type { Device, StorageDevice } from '@/types/device';

import { formatStorageSize } from '../model/storage-card';

export type StorageDeviceCardProps = {
  storage: StorageDevice;
  existingDevice: Device | undefined;
};

export function StorageDeviceCard({ storage, existingDevice }: StorageDeviceCardProps) {
  return (
    <RadioCard value={storage.uuid} className="items-stretch gap-1 text-left">
      <div className="flex items-center justify-between gap-2 font-semibold">
        <span className="truncate">{storage.label}</span>
        {storage.fsType ? <Badge variant="secondary">{storage.fsType}</Badge> : null}
      </div>
      <div className="text-muted-foreground flex items-center justify-between gap-2 text-sm">
        <span className="truncate">{storage.mount}</span>
        <span className="shrink-0">{formatStorageSize(storage.size)}</span>
      </div>
      {existingDevice ? (
        <Alert variant="warning" appearance="tinted" className="mt-2">
          <AlertDescription>Device already added to {existingDevice.name}</AlertDescription>
        </Alert>
      ) : null}
    </RadioCard>
  );
}
