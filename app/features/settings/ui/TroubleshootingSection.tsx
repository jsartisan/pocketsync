import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { IconDownload } from '@tabler/icons-react';

import { useExportLogsMutation } from '@/entities/settings/hooks/useBackupMutations';

import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';

export function TroubleshootingSection() {
  const exportLogs = useExportLogsMutation();

  const handleExportLogs = () =>
    exportLogs.mutate(undefined, {
      onSuccess: ({ canceled }) => {
        if (canceled) return;
        toast.success('Logs Exported', { description: 'Log files saved successfully.' });
      },
    });

  return (
    <SettingsSection title="Troubleshooting">
      <SettingRow
        title="Export Logs"
        description="Bundle all log files into a zip for easier sharing when troubleshooting."
      >
        <Button size="sm" isPending={exportLogs.isPending} onPress={handleExportLogs}>
          <Icon icon={IconDownload} size="sm" />
          Export Logs
        </Button>
      </SettingRow>
    </SettingsSection>
  );
}
