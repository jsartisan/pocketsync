import { useState } from 'react';
import { Switch } from 'ui/components/Switch';

import { useRetroAchievementsEnabled } from '@/entities/settings/hooks/useRetroAchievementsConfigQuery';
import {
  useRemoveRetroAchievementsConfigMutation,
  useSetRetroAchievementsConfigMutation,
} from '@/entities/settings/hooks/useRetroAchievementsMutations';
import type { RetroAchievementsConfig } from '@/types/settings';

import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';
import { RetroAchievementsStatus } from './RetroAchievementsStatus';
import { RetroAchievementsCredentialsForm } from './RetroAchievementsCredentialsForm';

export function RetroAchievementsSection() {
  const isConfigured = useRetroAchievementsEnabled();
  const setConfig = useSetRetroAchievementsConfigMutation();
  const removeConfig = useRemoveRetroAchievementsConfigMutation();
  const [isEnteringCredentials, setIsEnteringCredentials] = useState(false);

  const isConnected = isConfigured && !removeConfig.isPending;
  const isEnabled = isConnected || isEnteringCredentials;

  const handleToggle = (enabled: boolean) => {
    setIsEnteringCredentials(enabled);
    if (!enabled && isConfigured) removeConfig.mutate();
  };
  const handleSave = (config: RetroAchievementsConfig) => setConfig.mutate(config);

  return (
    <SettingsSection title="RetroAchievements">
      <SettingRow
        title="Enable Integration"
        description="Connect to RetroAchievements for enhanced ROM data"
      >
        <Switch aria-label="Enable Integration" isSelected={isEnabled} onChange={handleToggle} />
      </SettingRow>
      {isConnected ? <RetroAchievementsStatus /> : null}
      {isEnabled && !isConnected ? (
        <RetroAchievementsCredentialsForm isSaving={setConfig.isPending} onSave={handleSave} />
      ) : null}
    </SettingsSection>
  );
}
