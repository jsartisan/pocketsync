import { Icon } from 'ui/components/Icon';
import { Badge } from 'ui/components/Badge';
import { Button } from 'ui/components/Button';
import { Popover } from 'ui/components/Popover';
import { DialogTrigger } from 'ui/components/Dialog';
import type { DeviceProfile } from '@romie/device-profiles';
import { Card, CardContent, CardHeader, CardTitle } from 'ui/components/Card';
import { IconCheck, IconCpu, IconDatabase, IconSettings, IconX } from '@tabler/icons-react';

import type { Device } from '@/types/device';
import type { DeviceMountStatus } from '@/types/electron-api';

import { DeviceStatusRow } from './DeviceStatusRow';
import { DeleteDeviceButton } from './DeleteDeviceButton';
import { DeviceProfileSummary } from './DeviceProfileSummary';

export type DeviceStatusCardProps = {
  deviceId: string;
  device?: Device;
  profile?: DeviceProfile;
  mountStatus?: DeviceMountStatus;
  isSyncing: boolean;
};

export function DeviceStatusCard({
  deviceId,
  device,
  profile,
  mountStatus,
  isSyncing,
}: DeviceStatusCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Device Status</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <DeviceStatusRow icon={IconCpu} label={`${device?.deviceInfo?.label || 'unknown'}:`}>
          {mountStatus?.accessible ? (
            <Badge variant="success">
              <Icon icon={IconCheck} size="xxs" />
              Connected
            </Badge>
          ) : (
            <Badge variant="destructive">
              <Icon icon={IconX} size="xxs" />
              Disconnected
            </Badge>
          )}
        </DeviceStatusRow>
        <DeviceStatusRow icon={IconSettings} label="Device Profile:">
          {profile ? (
            <DialogTrigger>
              <Button variant="secondary" size="xs">
                {profile.name}
              </Button>
              <Popover
                placement="bottom start"
                className="max-h-[calc(100vh-17rem)] w-auto max-w-md min-w-72 overflow-y-auto"
              >
                <DeviceProfileSummary profile={profile} />
              </Popover>
            </DialogTrigger>
          ) : null}
        </DeviceStatusRow>
        {mountStatus?.accessible ? (
          <DeviceStatusRow icon={IconDatabase} label="Available Space:">
            <span className="font-medium">{mountStatus.freeSpace}</span>
          </DeviceStatusRow>
        ) : null}
        <div className="border-border flex justify-end border-t pt-3">
          <DeleteDeviceButton deviceId={deviceId} device={device} isDisabled={isSyncing} />
        </div>
      </CardContent>
    </Card>
  );
}
