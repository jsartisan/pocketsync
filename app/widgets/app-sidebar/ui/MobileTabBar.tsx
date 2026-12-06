import { cn } from 'ui/lib/utils';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { LinkButton } from 'ui/components/LinkButton';
import { useMatchRoute } from '@tanstack/react-router';
import {
  IconDeviceGamepad2,
  IconDots,
  IconFolder,
  IconHeart,
  IconUpload,
} from '@tabler/icons-react';

import { MobileDevicesSheet } from './MobileDevicesSheet';
import { MobileMoreSheet } from './MobileMoreSheet';
import { mobileNavActions, useOpenMobileNavSheet } from '../model/mobile-nav-store';

const tabStyles = cn(
  'text-muted-foreground h-14 flex-1 flex-col gap-1 rounded-none px-0 text-[11px] font-medium',
  'hover:bg-transparent pressed:bg-transparent pressed:shadow-none',
  'current:text-foreground'
);

/** Bottom navigation below the md breakpoint, where the sidebar is hidden. */
export function MobileTabBar() {
  const matchRoute = useMatchRoute();
  const { sheet, href } = useOpenMobileNavSheet();
  const onDevicePage =
    !!matchRoute({ to: '/devices/$deviceId', fuzzy: true }) || !!matchRoute({ to: '/add-device' });

  const handleOpenDevices = () => mobileNavActions.open('devices', href);
  const handleOpenMore = () => mobileNavActions.open('more', href);

  return (
    <nav
      aria-label="Main"
      className="bg-sidebar flex shrink-0 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <LinkButton to="/library" variant="ghost" className={tabStyles}>
        <Icon icon={IconFolder} size="md" />
        Library
      </LinkButton>
      <LinkButton to="/favorites" variant="ghost" className={tabStyles}>
        <Icon icon={IconHeart} size="md" />
        Favorites
      </LinkButton>
      <Button
        variant="ghost"
        className={tabStyles}
        data-current={onDevicePage || sheet === 'devices' || undefined}
        onPress={handleOpenDevices}
      >
        <Icon icon={IconDeviceGamepad2} size="md" />
        Devices
      </Button>
      <LinkButton to="/import" variant="ghost" className={tabStyles}>
        <Icon icon={IconUpload} size="md" />
        Import
      </LinkButton>
      <Button
        variant="ghost"
        className={tabStyles}
        data-current={sheet === 'more' || undefined}
        onPress={handleOpenMore}
      >
        <Icon icon={IconDots} size="md" />
        More
      </Button>
      <MobileDevicesSheet isOpen={sheet === 'devices'} />
      <MobileMoreSheet isOpen={sheet === 'more'} />
    </nav>
  );
}
