import { cn } from 'ui/lib/utils';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { LinkButton } from 'ui/components/LinkButton';
import { useMatchRoute } from '@tanstack/react-router';
import {
  IconApps,
  IconDeviceGamepad2,
  IconDots,
  IconFolder,
  IconFolders,
} from '@tabler/icons-react';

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
    !!matchRoute({ to: '/devices', fuzzy: true }) || !!matchRoute({ to: '/add-device' });

  const handleOpenMore = () => mobileNavActions.open('more', href);

  return (
    <nav
      aria-label="Main"
      className="bg-sidebar flex shrink-0 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <LinkButton to="/$shelf" params={{ shelf: 'library' }} variant="ghost" className={tabStyles}>
        <Icon icon={IconFolder} size="md" />
        Library
      </LinkButton>
      <LinkButton to="/$shelf" params={{ shelf: 'master' }} variant="ghost" className={tabStyles}>
        <Icon icon={IconFolders} size="md" />
        Master
      </LinkButton>
      <LinkButton to="/apps" variant="ghost" className={tabStyles}>
        <Icon icon={IconApps} size="md" />
        Apps
      </LinkButton>
      <LinkButton
        to="/devices"
        variant="ghost"
        className={tabStyles}
        data-current={onDevicePage || undefined}
      >
        <Icon icon={IconDeviceGamepad2} size="md" />
        Devices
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
      <MobileMoreSheet isOpen={sheet === 'more'} />
    </nav>
  );
}
