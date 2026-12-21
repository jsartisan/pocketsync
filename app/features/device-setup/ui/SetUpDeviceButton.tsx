import { Icon } from 'ui/components/Icon';
import { LinkButton } from 'ui/components/LinkButton';
import { IconWand } from '@tabler/icons-react';

import { thisDeviceName } from '@/shared/lib/this-device';

import { canSetUpThisDevice } from '../lib/can-set-up';

export type SetUpDeviceButtonProps = {
  variant?: 'default' | 'outline';
};

/** Opens the setup wizard, on the devices that can install emulators and games. */
export function SetUpDeviceButton({ variant = 'default' }: SetUpDeviceButtonProps) {
  if (!canSetUpThisDevice()) return null;
  return (
    <LinkButton to="/setup" variant={variant}>
      <Icon icon={IconWand} size="sm" />
      Set up this {thisDeviceName()}
    </LinkButton>
  );
}
