import type { Key } from 'react-aria-components';
import { Select, SelectItem } from 'ui/components/Select';

import { applyStyle, applyTheme } from '@/shared/lib/appearance';
import { APP_STYLES } from '@/shared/model/app-styles';
import { isAppStyle, type AppTheme } from '@/types/settings';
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

  const handleStyleChange = (key: Key | null) => {
    if (!isAppStyle(key)) return;
    applyStyle(key);
    updateSettings.mutate({ style: key });
  };

  const handleThemeChange = (key: Key | null) => {
    if (!isAppTheme(key)) return;
    void applyTheme(key);
    updateSettings.mutate({ theme: key });
  };

  return (
    <SettingsSection title="Appearance">
      <SettingRow title="Style" description="Changes the look of the whole app">
        <Select
          aria-label="Style"
          size="sm"
          className="w-44"
          placeholder="Select style"
          items={APP_STYLES}
          selectedKey={settings?.style ?? null}
          onSelectionChange={handleStyleChange}
        >
          {(option) => <SelectItem id={option.id}>{option.label}</SelectItem>}
        </Select>
      </SettingRow>
      <SettingRow title="Theme" description="Sets the default theme for the application">
        <Select
          aria-label="Theme"
          size="sm"
          className="w-44"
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
