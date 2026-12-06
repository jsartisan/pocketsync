import { Icon } from 'ui/components/Icon';
import { LinkButton } from 'ui/components/LinkButton';
import { IconDeviceGamepad2, IconPlus } from '@tabler/icons-react';

import { MobileNavSheet } from './MobileNavSheet';
import { useNavData } from '../model/nav-data';
import { mobileNavRowStyles } from '../lib/mobile-nav-row';

export type MobileDevicesSheetProps = {
  isOpen: boolean;
};

export function MobileDevicesSheet({ isOpen }: MobileDevicesSheetProps) {
  const { devices } = useNavData();

  return (
    <MobileNavSheet title="Devices" isOpen={isOpen}>
      <div className="flex flex-col gap-0.5 px-2">
        {devices.map((device) => (
          <LinkButton
            key={device.id}
            to="/devices/$deviceId"
            params={{ deviceId: device.id }}
            variant="ghost"
            className={mobileNavRowStyles}
          >
            <Icon icon={IconDeviceGamepad2} size="md" />
            <span className="truncate">{device.name}</span>
          </LinkButton>
        ))}
        <LinkButton to="/add-device" variant="ghost" className={mobileNavRowStyles}>
          <Icon icon={IconPlus} size="md" />
          Add device
        </LinkButton>
      </div>
    </MobileNavSheet>
  );
}
