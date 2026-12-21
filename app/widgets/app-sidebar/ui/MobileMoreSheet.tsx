import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconApps, IconBrandGithub, IconMoon, IconSettings, IconSun } from '@tabler/icons-react';
import { LinkButton } from 'ui/components/LinkButton';

import { toggleDarkMode, useIsDarkMode } from '@/shared/lib/appearance';
import { settingsDialogActions } from '@/features/settings/model/settings-dialog-store';

import { MobileNavSheet } from './MobileNavSheet';
import { mobileNavActions } from '../model/mobile-nav-store';
import { mobileNavRowStyles } from '../lib/mobile-nav-row';

const ISSUES_URL = 'https://github.com/jsartisan/pokketsync/issues';

export type MobileMoreSheetProps = {
  isOpen: boolean;
};

export function MobileMoreSheet({ isOpen }: MobileMoreSheetProps) {
  const isDark = useIsDarkMode();

  const handleOpenPreferences = () => {
    mobileNavActions.close();
    settingsDialogActions.open();
  };
  const handleToggleDarkMode = () => void toggleDarkMode();
  const handleCloseSheet = () => mobileNavActions.close();
  const handleOpenIssues = () => window.util.openExternalLink(ISSUES_URL);

  return (
    <MobileNavSheet title="More" isOpen={isOpen}>
      <div className="flex flex-col gap-0.5 px-2">
        <LinkButton
          to="/apps"
          variant="ghost"
          className={mobileNavRowStyles}
          onClick={handleCloseSheet}
        >
          <Icon icon={IconApps} size="md" />
          Apps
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
          Pokketsync on GitHub
        </Button>
      </div>
    </MobileNavSheet>
  );
}
