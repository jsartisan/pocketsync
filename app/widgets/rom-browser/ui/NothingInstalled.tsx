import { Icon } from 'ui/components/Icon';
import { IconDeviceGamepad2 } from '@tabler/icons-react';
import { LinkButton } from 'ui/components/LinkButton';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from 'ui/components/Empty';

import { thisDeviceName } from '@/shared/lib/this-device';
import { SetUpDeviceButton } from '@/features/device-setup/ui/SetUpDeviceButton';

/** The library before any game is installed on this device. */
export function NothingInstalled() {
  const device = thisDeviceName();
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={IconDeviceGamepad2} size="lg" />
        </EmptyMedia>
        <EmptyTitle>No games on this {device} yet</EmptyTitle>
        <EmptyDescription>
          Install games from the master library, and they play here even with the library drive
          unplugged.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center">
        <SetUpDeviceButton />
        <LinkButton to="/$shelf" params={{ shelf: 'master' }} variant="outline">
          Browse the master library
        </LinkButton>
      </EmptyContent>
    </Empty>
  );
}
