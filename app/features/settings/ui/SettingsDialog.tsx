import { IconX } from '@tabler/icons-react';
import { Icon } from 'ui/components/Icon';
import { Modal } from 'ui/components/Modal';
import { Button } from 'ui/components/Button';
import { Separator } from 'ui/components/Separator';
import { Dialog, DialogHeader, DialogTitle } from 'ui/components/Dialog';

import { MediaSection } from './MediaSection';
import { PrivacySection } from './PrivacySection';
import { DatabaseSection } from './DatabaseSection';
import { AppearanceSection } from './AppearanceSection';
import { TroubleshootingSection } from './TroubleshootingSection';
import { RetroAchievementsSection } from './RetroAchievementsSection';
import { settingsDialogActions, useSettingsDialogOpen } from '../model/settings-dialog-store';

export function SettingsDialog() {
  const isOpen = useSettingsDialogOpen();
  const handleClose = () => settingsDialogActions.setOpen(false);

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={settingsDialogActions.setOpen}
      className="h-[80vh] max-h-[700px] w-[90vw] max-w-[1000px]"
    >
      <Dialog className="flex h-full flex-col p-0">
        <DialogHeader className="flex-row items-center justify-between border-b px-6 py-4">
          <DialogTitle>Preferences</DialogTitle>
          <Button variant="ghost" size="icon-sm" aria-label="Close" onPress={handleClose}>
            <Icon icon={IconX} size="sm" />
          </Button>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto p-6">
          <AppearanceSection />
          <Separator />
          <MediaSection />
          <Separator />
          <RetroAchievementsSection />
          <Separator />
          <PrivacySection />
          <Separator />
          <DatabaseSection />
          <Separator />
          <TroubleshootingSection />
        </div>
      </Dialog>
    </Modal>
  );
}
