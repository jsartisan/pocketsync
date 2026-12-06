import { useState, type ReactNode } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconSettings } from '@tabler/icons-react';
import { ConfirmDialog } from 'ui/components/ConfirmDialog';
import { Alert, AlertDescription, AlertLink } from 'ui/components/Alert';

import { pluralize } from '@/utils/string.utils';
import { useAvailableUpdate } from '@/shared/lib/app-update';
import { settingsDialogActions } from '@/features/settings/model/settings-dialog-store';

export type AppToolbarProps = {
  actions?: ReactNode;
  search?: ReactNode;
  unavailableCount?: number;
  onFilterUnavailable?: () => void;
  onRemoveUnavailable?: () => void;
};

export function AppToolbar({
  actions,
  search,
  unavailableCount = 0,
  onFilterUnavailable,
  onRemoveUnavailable,
}: AppToolbarProps) {
  const updateVersion = useAvailableUpdate();
  const [unavailableDismissed, setUnavailableDismissed] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleInstallUpdate = () => void window.update.quitAndInstall();
  const handleDismissUnavailable = () => setUnavailableDismissed(true);
  const handleAskRemove = () => setConfirmOpen(true);
  const handleConfirmRemove = () => {
    setConfirmOpen(false);
    onRemoveUnavailable?.();
  };
  const romWord = pluralize(unavailableCount, 'ROM');

  return (
    <div className="flex shrink-0 flex-col">
      {updateVersion ? (
        <Alert variant="info" appearance="tinted" className="rounded-none">
          <AlertDescription>
            <AlertLink onPress={handleInstallUpdate}>
              {updateVersion} is ready! Click here to restart and install the update.
            </AlertLink>
          </AlertDescription>
        </Alert>
      ) : null}
      {unavailableCount > 0 && !unavailableDismissed ? (
        <Alert
          variant="warning"
          appearance="tinted"
          className="app-region-no-drag rounded-none"
          onDismiss={handleDismissUnavailable}
        >
          <AlertDescription>
            <AlertLink onPress={onFilterUnavailable}>
              {unavailableCount} {romWord}
            </AlertLink>{' '}
            {pluralize(unavailableCount, 'has', 'have')} missing or moved files.{' '}
            <AlertLink onPress={handleAskRemove}>Remove from library</AlertLink>
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="app-region-drag flex items-center gap-2 py-2.5 pr-5 pl-2 max-md:px-3">
        <div className="app-region-no-drag max-md:empty:hidden md:flex-1">{actions}</div>
        <div className="app-region-no-drag flex items-center gap-2 max-md:min-w-0 max-md:flex-1">
          {search}
        </div>
        <Button
          className="app-region-no-drag max-md:hidden"
          variant="ghost"
          size="icon-sm"
          aria-label="Settings"
          onPress={settingsDialogActions.open}
        >
          <Icon icon={IconSettings} size="sm" />
        </Button>
      </div>
      <ConfirmDialog
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={handleConfirmRemove}
        title="Remove Unavailable ROMs"
        description={`Are you sure you want to remove ${unavailableCount} unavailable ${romWord} from your library?`}
        confirmLabel="Remove All"
      />
    </div>
  );
}
