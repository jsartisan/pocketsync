import type { Key } from 'react-aria-components';
import { Select, SelectItem } from 'ui/components/Select';

import { applyTheme } from '@/shared/lib/dark-mode';
import type { AppTheme } from '@/types/settings';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { useUpdateAppSettingsMutation } from '@/entities/settings/hooks/useUpdateAppSettingsMutation';

import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';

const THEME_OPTIONS: { id: AppTheme; label: string }[] = [
  { id: 'system', label: 'Use system setting' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

const isAppTheme = (key: Key | null): key is AppTheme =>
  THEME_OPTIONS.some((option) => option.id === key);

export function AppearanceSection() {
  const { data: settings } = useAppSettingsQuery();
  const updateSettings = useUpdateAppSettingsMutation();

  const handleThemeChange = (key: Key | null) => {
    if (!isAppTheme(key)) return;
    void applyTheme(key);
    updateSettings.mutate({ theme: key });
  };

  return (
    <SettingsSection title="Appearance">
      <SettingRow title="Theme" description="Sets the default theme for the application">
        <Select
          aria-label="Theme"
          size="sm"
          className="w-full"
          placeholder="Select theme"
          items={THEME_OPTIONS}
          selectedKey={settings?.theme ?? null}
          onSelectionChange={handleThemeChange}
        >
          {(option) => <SelectItem id={option.id}>{option.label}</SelectItem>}
        </Select>
      </SettingRow>
    </SettingsSection>
  );
}
