import { useState } from 'react';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { TextField } from 'ui/components/TextField';
import { useNavigate } from '@tanstack/react-router';
import { DialogTitle } from 'ui/components/Dialog';

import type { StorageDevice } from '@/types/device';
import { useCreateDeviceMutation } from '@/entities/device/hooks/useDeviceMutations';

import { ProfileSelect } from './ProfileSelect';
import { CustomProfileUpload } from './CustomProfileUpload';
import { DEFAULT_PROFILE_ID } from '../model/profile-options';

export type DeviceAddFormProps = {
  storageDevice: StorageDevice;
  onCancel: () => void;
};

/** Mounted fresh each time the dialog opens, so the defaults come from the card the user picked. */
export function DeviceAddForm({ storageDevice, onCancel }: DeviceAddFormProps) {
  const navigate = useNavigate();
  const createDevice = useCreateDeviceMutation();
  const [name, setName] = useState(storageDevice.label);
  const [profileId, setProfileId] = useState(DEFAULT_PROFILE_ID);

  const handleSubmit = () =>
    createDevice.mutate(
      { name, profileId, deviceInfo: { ...storageDevice } },
      {
        onSuccess: (device) => {
          toast.success('Device Created', {
            description: `Device '${device.name}' has been created successfully.`,
          });
          void navigate({ to: '/devices/$deviceId', params: { deviceId: device.id } });
        },
      }
    );

  return (
    <div className="flex flex-col gap-4">
      <DialogTitle>Add Device ({storageDevice.label})</DialogTitle>
      <TextField label="Device Name" value={name} onChange={setName} />
      <ProfileSelect value={profileId} onChange={setProfileId} />
      <CustomProfileUpload onUploaded={setProfileId} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" isDisabled={createDevice.isPending} onPress={onCancel}>
          Cancel
        </Button>
        <Button isPending={createDevice.isPending} onPress={handleSubmit}>
          {createDevice.isPending ? 'Adding...' : 'Add Device'}
        </Button>
      </div>
    </div>
  );
}
