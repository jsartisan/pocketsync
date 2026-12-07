import { Switch } from 'ui/components/Switch';

import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { useUpdateAppSettingsMutation } from '@/entities/settings/hooks/useUpdateAppSettingsMutation';

import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';

export function PrivacySection() {
  const { data: settings } = useAppSettingsQuery();
  const updateSettings = useUpdateAppSettingsMutation();

  const handleCrashReportingChange = (crashReporting: boolean) =>
    updateSettings.mutate({ crashReporting });

  return (
    <SettingsSection title="Privacy">
      <SettingRow
        title="Send crash reports"
        description="Your games and library are never uploaded. Applies after a restart."
      >
        <Switch
          aria-label="Send crash reports"
          isSelected={settings?.crashReporting ?? true}
          onChange={handleCrashReportingChange}
        />
      </SettingRow>
    </SettingsSection>
  );
}
