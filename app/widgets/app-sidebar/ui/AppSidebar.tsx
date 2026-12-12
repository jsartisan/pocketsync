import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { LinkButton } from 'ui/components/LinkButton';
import {
  IconApps,
  IconBrandGithub,
  IconDeviceGamepad2,
  IconFilterStar,
  IconFolder,
  IconFolders,
  IconMoon,
  IconPlus,
  IconSun,
  IconWand,
} from '@tabler/icons-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
} from 'ui/components/Sidebar';

import type { SystemCode } from '@/types/system';
import { SidebarCount } from '@/shared/ui/SidebarCount';
import { SidebarNavLink, sidebarNavLinkStyles } from '@/shared/ui/SidebarNavLink';
import { toggleDarkMode, useIsDarkMode } from '@/shared/lib/appearance';
import { SidebarSectionHeader } from '@/shared/ui/SidebarSectionHeader';
import { thisDeviceName } from '@/shared/lib/this-device';
import { canSetUpThisDevice } from '@/features/device-setup/lib/can-set-up';
import { useUpdateAppSettingsMutation } from '@/entities/settings/hooks/useUpdateAppSettingsMutation';

import { TagsSection } from './TagsSection';
import { SystemsSection } from './SystemsSection';
import { useNavData } from '../model/nav-data';

const ISSUES_URL = 'https://github.com/jsartisan/pocketsync/issues';

export function AppSidebar() {
  const { shelf, counts, devices, systems, tags, collections } = useNavData();
  const updateSettings = useUpdateAppSettingsMutation();
  const isDark = useIsDarkMode();

  const handleReorder = (systemOrder: SystemCode[]) => updateSettings.mutate({ systemOrder });
  const handleOpenIssues = () => window.util.openExternalLink(ISSUES_URL);
  const handleToggleDarkMode = () => void toggleDarkMode();

  return (
    <Sidebar collapsible="none" className="bg-sidebar shrink-0 max-md:hidden">
      <SidebarHeader className="app-region-drag h-8 shrink-0 p-0" />
      <SidebarContent className="gap-4 py-1">
        <SidebarGroup className="flex flex-col gap-0.5">
          <SidebarNavLink to="/add-device">
            <Icon icon={IconPlus} size="sm" />
            <span className="box-trim">Add device</span>
          </SidebarNavLink>
          <LinkButton
            to="/$shelf"
            params={{ shelf: 'library' }}
            variant="ghost"
            className={sidebarNavLinkStyles}
          >
            <Icon icon={IconFolder} size="sm" />
            <span className="box-trim">Library</span>
            <SidebarCount count={counts.library} />
          </LinkButton>
          <LinkButton
            to="/$shelf"
            params={{ shelf: 'master' }}
            variant="ghost"
            className={sidebarNavLinkStyles}
          >
            <Icon icon={IconFolders} size="sm" />
            <span className="box-trim">Master library</span>
            <SidebarCount count={counts.master} />
          </LinkButton>
          <SidebarNavLink to="/apps">
            <Icon icon={IconApps} size="sm" />
            <span className="box-trim">Apps</span>
          </SidebarNavLink>
          {canSetUpThisDevice() ? (
            <SidebarNavLink to="/setup">
              <Icon icon={IconWand} size="sm" />
              <span className="box-trim">Set up this {thisDeviceName()}</span>
            </SidebarNavLink>
          ) : null}
        </SidebarGroup>
        {devices.length > 0 ? (
          <SidebarGroup className="flex flex-col gap-1">
            <SidebarSectionHeader label="Devices" />
            <div className="flex flex-col gap-0.5">
              {devices.map((device) => (
                <LinkButton
                  key={device.id}
                  to="/devices/$deviceId"
                  params={{ deviceId: device.id }}
                  variant="ghost"
                  className={sidebarNavLinkStyles}
                >
                  <Icon icon={IconDeviceGamepad2} size="sm" />
                  <span className="box-trim truncate">{device.name}</span>
                </LinkButton>
              ))}
            </div>
          </SidebarGroup>
        ) : null}
        {collections.length > 0 ? (
          <SidebarGroup className="flex flex-col gap-1">
            <SidebarSectionHeader label="Collections" />
            <div className="flex flex-col gap-0.5">
              {collections.map((collection) => (
                <LinkButton
                  key={collection.id}
                  to="/$shelf/collections/$collectionId"
                  params={{ shelf, collectionId: collection.id }}
                  variant="ghost"
                  className={sidebarNavLinkStyles}
                >
                  <Icon icon={IconFilterStar} size="sm" />
                  <span className="box-trim truncate">{collection.name}</span>
                </LinkButton>
              ))}
            </div>
          </SidebarGroup>
        ) : null}
        {systems.length > 0 ? (
          <SidebarGroup className="flex flex-col gap-1">
            <SidebarSectionHeader label="Systems" />
            <SystemsSection shelf={shelf} systems={systems} onReorder={handleReorder} />
          </SidebarGroup>
        ) : null}
        <SidebarGroup className="flex flex-col gap-2">
          <SidebarSectionHeader label="Tags" />
          <TagsSection shelf={shelf} tags={tags} />
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="flex-row items-center gap-1 px-3">
        <span className="font-logo text-muted-foreground grow text-3xl leading-none select-none">
          Pocketsync
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Pocketsync on GitHub"
          onPress={handleOpenIssues}
        >
          <Icon icon={IconBrandGithub} size="sm" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={isDark ? 'Use light mode' : 'Use dark mode'}
          onPress={handleToggleDarkMode}
        >
          <Icon icon={isDark ? IconMoon : IconSun} size="sm" />
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
