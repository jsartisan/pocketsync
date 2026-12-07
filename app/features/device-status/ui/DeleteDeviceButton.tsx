import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconTrash } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { ConfirmDialog } from 'ui/components/ConfirmDialog';

import type { Device } from '@/types/device';
import { useRemoveDeviceMutation } from '@/entities/device/hooks/useDeviceMutations';

export type DeleteDeviceButtonProps = {
  deviceId: string;
  device?: Device;
  isDisabled?: boolean;
};

export function DeleteDeviceButton({ deviceId, device, isDisabled }: DeleteDeviceButtonProps) {
  const navigate = useNavigate();
  const removeDevice = useRemoveDeviceMutation();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const name = device ? `"${device.name}"` : 'this device';

  const handleAskDelete = () => setConfirmOpen(true);
  const handleConfirmDelete = () =>
    removeDevice.mutate(deviceId, {
      onSuccess: () => void navigate({ to: '/$shelf', params: { shelf: 'library' } }),
      onSettled: () => setConfirmOpen(false),
    });

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive"
        isDisabled={isDisabled}
        onPress={handleAskDelete}
      >
        <Icon icon={IconTrash} size="sm" />
        Delete device
      </Button>
      <ConfirmDialog
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={handleConfirmDelete}
        isPending={removeDevice.isPending}
        title="Delete Device"
        description={`Delete ${name}? This will remove it from Pocketsync. Your SD card files won't be affected.`}
        confirmLabel="Delete"
      />
    </>
  );
}
