import { useState } from 'react';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { TextField } from 'ui/components/TextField';
import { DialogTitle } from 'ui/components/Dialog';
import { useNavigate } from '@tanstack/react-router';

import { usePairNetworkDeviceMutation } from '@/entities/device/hooks/useDeviceMutations';

import { ProfileSelect } from './ProfileSelect';
import { NETWORK_DEVICE_DEFAULTS } from '../model/network-device';

export type NetworkDeviceFormProps = {
  onCancel: () => void;
};

/** Signs in to a device on the network once, so later syncs can reach it without a password. */
export function NetworkDeviceForm({ onCancel }: NetworkDeviceFormProps) {
  const navigate = useNavigate();
  const pair = usePairNetworkDeviceMutation();
  const [name, setName] = useState(NETWORK_DEVICE_DEFAULTS.name);
  const [host, setHost] = useState(NETWORK_DEVICE_DEFAULTS.host);
  const [username, setUsername] = useState(NETWORK_DEVICE_DEFAULTS.username);
  const [password, setPassword] = useState('');
  const [profileId, setProfileId] = useState(NETWORK_DEVICE_DEFAULTS.profileId);

  const handleSubmit = () =>
    pair.mutate(
      { name, profileId, label: host, host, port: 22, username, password },
      {
        onSuccess: (device) => {
          toast.success('Device connected', { description: `${device.name} is ready to sync.` });
          void navigate({ to: '/devices/$deviceId', params: { deviceId: device.id } });
        },
      }
    );

  return (
    <div className="flex flex-col gap-4">
      <DialogTitle>Connect a Steam Deck over Wi-Fi</DialogTitle>
      <p className="text-muted-foreground text-sm">
        On the Deck, switch to Desktop Mode, open Konsole, and run <code>passwd</code> to set a
        password, then <code>sudo systemctl enable --now sshd</code> to turn on SSH. Pocketsync uses
        the password once to install its own key, and doesn’t save it.
      </p>
      <TextField label="Device Name" value={name} onChange={setName} />
      <TextField
        label="Address"
        description="steamdeck.local works on most home networks. An IP address works too."
        value={host}
        onChange={setHost}
      />
      <TextField label="Username" value={username} onChange={setUsername} />
      <TextField label="Password" type="password" value={password} onChange={setPassword} />
      <ProfileSelect value={profileId} onChange={setProfileId} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" isDisabled={pair.isPending} onPress={onCancel}>
          Cancel
        </Button>
        <Button isPending={pair.isPending} isDisabled={!host || !password} onPress={handleSubmit}>
          {pair.isPending ? 'Connecting...' : 'Connect'}
        </Button>
      </div>
    </div>
  );
}
