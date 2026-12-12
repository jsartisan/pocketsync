import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconBrandGithub, IconMoon, IconSettings, IconSun, IconWand } from '@tabler/icons-react';
import { LinkButton } from 'ui/components/LinkButton';

import { toggleDarkMode, useIsDarkMode } from '@/shared/lib/appearance';
import { thisDeviceName } from '@/shared/lib/this-device';
import { canSetUpThisDevice } from '@/features/device-setup/lib/can-set-up';
import { settingsDialogActions } from '@/features/settings/model/settings-dialog-store';

import { MobileNavSheet } from './MobileNavSheet';
import { mobileNavActions } from '../model/mobile-nav-store';
import { mobileNavRowStyles } from '../lib/mobile-nav-row';

const ISSUES_URL = 'https://github.com/jsartisan/pocketsync/issues';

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
        {canSetUpThisDevice() ? (
          <LinkButton
            to="/setup"
            variant="ghost"
            className={mobileNavRowStyles}
            onClick={handleCloseSheet}
          >
            <Icon icon={IconWand} size="md" />
            Set up this {thisDeviceName()}
          </LinkButton>
        ) : null}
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
    </MobileNavSheet>
  );
}
