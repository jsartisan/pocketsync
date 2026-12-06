import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { LinkButton } from 'ui/components/LinkButton';
import { IconBrandGithub, IconCpu, IconMoon, IconSettings, IconSun } from '@tabler/icons-react';

import { getSystemDisplayName } from '@/utils/systems';
import { SidebarCount } from '@/shared/ui/SidebarCount';
import { SidebarSectionHeader } from '@/shared/ui/SidebarSectionHeader';
import { toggleDarkMode, useIsDarkMode } from '@/shared/lib/appearance';
import { settingsDialogActions } from '@/features/settings/model/settings-dialog-store';

import { TagsSection } from './TagsSection';
import { MobileNavSheet } from './MobileNavSheet';
import { useNavData } from '../model/nav-data';
import { mobileNavActions } from '../model/mobile-nav-store';
import { mobileNavRowStyles } from '../lib/mobile-nav-row';

const ISSUES_URL = 'https://github.com/jsartisan/pocketsync/issues';

export type MobileMoreSheetProps = {
  isOpen: boolean;
};

export function MobileMoreSheet({ isOpen }: MobileMoreSheetProps) {
  const { systems, tags } = useNavData();
  const isDark = useIsDarkMode();

  const handleOpenPreferences = () => {
    mobileNavActions.close();
    settingsDialogActions.open();
  };
  const handleToggleDarkMode = () => void toggleDarkMode();
  const handleOpenIssues = () => window.util.openExternalLink(ISSUES_URL);

  return (
    <MobileNavSheet title="More" isOpen={isOpen}>
      <div className="flex flex-col gap-0.5 px-2">
        <LinkButton to="/emulators" variant="ghost" className={mobileNavRowStyles}>
          <Icon icon={IconCpu} size="md" />
          Emulators
        </LinkButton>
        <Button variant="ghost" className={mobileNavRowStyles} onPress={handleOpenPreferences}>
          <Icon icon={IconSettings} size="md" />
          Preferences
        </Button>
        <Button variant="ghost" className={mobileNavRowStyles} onPress={handleToggleDarkMode}>
          <Icon icon={isDark ? IconMoon : IconSun} size="md" />
          {isDark ? 'Use light mode' : 'Use dark mode'}
        </Button>
        <Button variant="ghost" className={mobileNavRowStyles} onPress={handleOpenIssues}>
          <Icon icon={IconBrandGithub} size="md" />
          Pocketsync on GitHub
        </Button>
      </div>
      {systems.length > 0 ? (
        <div className="flex flex-col gap-1 px-2">
          <SidebarSectionHeader label="Systems" className="px-3" />
          {systems.map(([code, count]) => (
            <LinkButton
              key={code}
              to="/systems/$system"
              params={{ system: code }}
              variant="ghost"
              className={mobileNavRowStyles}
            >
              <span className="truncate">{getSystemDisplayName(code)}</span>
              <SidebarCount count={count} />
            </LinkButton>
          ))}
        </div>
      ) : null}
      <div className="flex flex-col gap-2 px-2">
        <SidebarSectionHeader label="Tags" className="px-3" />
        <TagsSection tags={tags} />
      </div>
    </MobileNavSheet>
  );
}
