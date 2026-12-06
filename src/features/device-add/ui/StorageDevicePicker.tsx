import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { Skeleton } from 'ui/components/Skeleton';
import { RadioCardGroup } from 'ui/components/RadioCardGroup';
import { Alert, AlertDescription } from 'ui/components/Alert';
import { IconDeviceSdCard, IconFolder, IconRefresh } from '@tabler/icons-react';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'ui/components/Empty';

import type { StorageDevice } from '@/types/device';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { useStorageDevicesQuery } from '@/entities/device/hooks/useStorageDevicesQuery';
import { usePickFolderMutation } from '@/entities/device/hooks/useDeviceMutations';

import { DeviceAddDialog } from './DeviceAddDialog';
import { StorageDeviceCard } from './StorageDeviceCard';
import { deviceUsingStorage } from '../model/storage-card';

const GRID_CLASS = 'grid grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] gap-3';

/** Lists the mounted storage devices; picking one opens the form that turns it into a device. */
export function StorageDevicePicker() {
  const storage = useStorageDevicesQuery();
  const { data: devices = [] } = useDevicesQuery();
  const pickFolder = usePickFolderMutation();
  // The picked card outlives the dialog's open state so the form stays drawn while the dialog animates out.
  const [picked, setPicked] = useState<StorageDevice | null>(null);
  const [isDialogOpen, setDialogOpen] = useState(false);

  const storageDevices = storage.data ?? [];

  const handleRefresh = () => void storage.refetch();
  const handlePick = (uuid: string) => {
    setPicked(storageDevices.find((device) => device.uuid === uuid) ?? null);
    setDialogOpen(true);
  };
  const handleCloseDialog = () => setDialogOpen(false);
  const handlePickFolder = () =>
    pickFolder.mutate(undefined, {
      onSuccess: (folder) => {
        if (!folder) return;
        setPicked(folder);
        setDialogOpen(true);
      },
    });

  const renderContent = () => {
    if (storage.isFetching) {
      return (
        <div className={GRID_CLASS}>
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      );
    }
    if (storageDevices.length === 0) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={IconDeviceSdCard} size="lg" />
            </EmptyMedia>
            <EmptyTitle>No storage devices found</EmptyTitle>
            <EmptyDescription>
              Insert an SD card and refresh, or choose a folder on this computer.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }
    return (
      <RadioCardGroup
        aria-label="Storage devices"
        value={isDialogOpen && picked ? picked.uuid : null}
        onChange={handlePick}
        gridClassName={GRID_CLASS}
      >
        {storageDevices.map((device) => (
          <StorageDeviceCard
            key={device.uuid}
            storage={device}
            existingDevice={deviceUsingStorage(device, devices)}
          />
        ))}
      </RadioCardGroup>
    );
  };

  return (
    <div>
      {storage.isError ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>Couldn’t fetch storage devices.</AlertDescription>
        </Alert>
      ) : null}
      <div className="mb-6 flex gap-2">
        <Button size="sm" variant="ghost" isPending={storage.isFetching} onPress={handleRefresh}>
          <Icon icon={IconRefresh} size="sm" />
          {storage.isFetching ? 'Loading devices...' : 'Refresh device list'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          isPending={pickFolder.isPending}
          onPress={handlePickFolder}
        >
          <Icon icon={IconFolder} size="sm" />
          Choose a folder
        </Button>
      </div>
      {renderContent()}
      <DeviceAddDialog storageDevice={picked} isOpen={isDialogOpen} onClose={handleCloseDialog} />
    </div>
  );
}
