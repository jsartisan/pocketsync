import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { LinkButton } from 'ui/components/LinkButton';
import {
  IconBrandDiscord,
  IconDeviceGamepad2,
  IconFolder,
  IconHeart,
  IconMoon,
  IconPlus,
  IconSun,
  IconUpload,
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
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { useRomStatsQuery } from '@/entities/rom/hooks/useRomStatsQuery';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { useUpdateAppSettingsMutation } from '@/entities/settings/hooks/useUpdateAppSettingsMutation';

import { TagsSection } from './TagsSection';
import { SystemsSection } from './SystemsSection';
import { orderSystems } from '../lib/order-systems';

const DISCORD_INVITE_URL = 'https://discord.gg/ZmhHgEfAsD';
const SPONSOR_URL = 'https://github.com/sponsors/JZimz';

export function AppSidebar() {
  const { stats } = useRomStatsQuery();
  const { data: roms = [] } = useRomsQuery();
  const { data: devices = [] } = useDevicesQuery();
  const { data: settings } = useAppSettingsQuery();
  const updateSettings = useUpdateAppSettingsMutation();
  const isDark = useIsDarkMode();

  let favoriteCount = 0;
  for (const rom of roms) {
    if (rom.favorite) favoriteCount += 1;
  }
  const systems = orderSystems(stats.systemCounts, settings?.systemOrder);
  const tags = Object.values(stats.tagStats)
    .map(({ tag }) => tag)
    .sort((a, b) => a.localeCompare(b));

  const handleReorder = (systemOrder: SystemCode[]) => updateSettings.mutate({ systemOrder });
  const handleOpenDiscord = () => window.util.openExternalLink(DISCORD_INVITE_URL);
  const handleOpenSponsor = () => window.util.openExternalLink(SPONSOR_URL);
  const handleToggleDarkMode = () => void toggleDarkMode();

  return (
    <Sidebar collapsible="none" className="bg-sidebar shrink-0">
      <SidebarHeader className="app-region-drag h-8 shrink-0 p-0" />
      <SidebarContent className="gap-4 py-1">
        <SidebarGroup className="flex flex-col gap-0.5">
          <SidebarNavLink to="/import">
            <Icon icon={IconUpload} size="sm" />
            <span className="box-trim">Import</span>
          </SidebarNavLink>
          <SidebarNavLink to="/add-device">
            <Icon icon={IconPlus} size="sm" />
            <span className="box-trim">Add device</span>
          </SidebarNavLink>
          <SidebarNavLink to="/library">
            <Icon icon={IconFolder} size="sm" />
            <span className="box-trim">Library</span>
            <SidebarCount count={stats.totalRoms} />
          </SidebarNavLink>
          <SidebarNavLink to="/favorites">
            <Icon icon={IconHeart} size="sm" />
            <span className="box-trim">Favorites</span>
            <SidebarCount count={favoriteCount} />
          </SidebarNavLink>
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
        {systems.length > 0 ? (
          <SidebarGroup className="flex flex-col gap-1">
            <SidebarSectionHeader label="Systems" />
            <SystemsSection systems={systems} onReorder={handleReorder} />
          </SidebarGroup>
        ) : null}
        <SidebarGroup className="flex flex-col gap-2">
          <SidebarSectionHeader label="Tags" />
          <TagsSection tags={tags} />
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="flex-row items-center gap-1 px-3">
        <span className="font-logo grow text-3xl leading-none select-none">ROMie</span>
        <Button variant="ghost" size="icon-sm" aria-label="Discord" onPress={handleOpenDiscord}>
          <Icon icon={IconBrandDiscord} size="sm" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Sponsor on GitHub"
          onPress={handleOpenSponsor}
        >
          <Icon icon={IconHeart} size="sm" />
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
