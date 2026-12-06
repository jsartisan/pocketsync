import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { ConfirmDialog } from 'ui/components/ConfirmDialog';
import { IconDownload, IconTrash, IconUpload } from '@tabler/icons-react';

import {
  useExportDatabaseBackupMutation,
  useImportDatabaseBackupMutation,
  useResetDatabaseMutation,
} from '@/entities/settings/hooks/useBackupMutations';

import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';
import { ResetDatabaseDialog } from './ResetDatabaseDialog';

const RESET_CONFIRM_WORD = 'DELETE';

export function DatabaseSection() {
  const exportBackup = useExportDatabaseBackupMutation();
  const importBackup = useImportDatabaseBackupMutation();
  const resetDatabase = useResetDatabaseMutation();
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');

  const isDatabaseBusy =
    exportBackup.isPending || importBackup.isPending || resetDatabase.isPending;

  const handleExportBackup = () =>
    exportBackup.mutate(undefined, {
      onSuccess: ({ canceled }) => {
        if (canceled) return;
        toast.success('Backup Exported', { description: 'Database backup saved successfully.' });
      },
    });

  const handleAskRestore = () => setRestoreConfirmOpen(true);
  const handleConfirmRestore = () => {
    setRestoreConfirmOpen(false);
    importBackup.mutate(undefined, {
      onSuccess: ({ canceled }) => {
        if (canceled) return;
        toast.warning('Restore Complete', {
          description: 'Database restored. Restarting Pocketsync...',
        });
      },
    });
  };

  const handleOpenReset = () => {
    setResetConfirmText('');
    setResetOpen(true);
  };
  const handleConfirmReset = () =>
    resetDatabase.mutate(undefined, {
      onSuccess: () => {
        toast.warning('Reset Complete', {
          description: 'Database deleted. Restarting Pocketsync...',
        });
        setResetOpen(false);
      },
    });

  return (
    <SettingsSection title="Database Management">
      <SettingRow
        title="Export Backup"
        description="Save a zip file containing your Pocketsync database (ROMs, playlists, devices, and settings)."
      >
        <Button
          size="sm"
          isPending={exportBackup.isPending}
          isDisabled={isDatabaseBusy}
          onPress={handleExportBackup}
        >
          <Icon icon={IconDownload} size="sm" />
          Export
        </Button>
      </SettingRow>
      <SettingRow
        title="Restore Backup"
        description="Restore from a zip backup. App restarts after import."
      >
        <Button
          size="sm"
          variant="secondary"
          isPending={importBackup.isPending}
          isDisabled={isDatabaseBusy}
          onPress={handleAskRestore}
        >
          <Icon icon={IconUpload} size="sm" />
          Restore
        </Button>
      </SettingRow>
      <SettingRow
        title="Reset Database"
        description="Clears all ROM entries, playlists, devices, and settings from Pocketsync. Your actual ROM files stay untouched."
      >
        <Button
          size="sm"
          variant="destructive"
          isPending={resetDatabase.isPending}
          isDisabled={isDatabaseBusy}
          onPress={handleOpenReset}
        >
          <Icon icon={IconTrash} size="sm" />
          Reset
        </Button>
      </SettingRow>
      <ConfirmDialog
        isOpen={restoreConfirmOpen}
        onOpenChange={setRestoreConfirmOpen}
        onConfirm={handleConfirmRestore}
        title="Restore database"
        description="Restoring a backup will replace your current database and restart the app. Export a backup first if you want to keep your current data."
        confirmLabel="Continue"
        variant="default"
      />
      <ResetDatabaseDialog
        isOpen={resetOpen}
        onOpenChange={setResetOpen}
        confirmWord={RESET_CONFIRM_WORD}
        confirmText={resetConfirmText}
        onConfirmTextChange={setResetConfirmText}
        isPending={resetDatabase.isPending}
        onConfirm={handleConfirmReset}
      />
    </SettingsSection>
  );
}
