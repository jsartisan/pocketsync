import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { TextField } from 'ui/components/TextField';
import { TextField as AriaTextField } from 'react-aria-components';
import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { InputGroup, InputGroupAddon, InputGroupInput } from 'ui/components/InputGroup';

import type { RetroAchievementsConfig } from '@/types/settings';

import { SettingRow } from './SettingRow';

const RA_CONTROL_PANEL_URL = 'https://retroachievements.org/controlpanel.php';

export type RetroAchievementsCredentialsFormProps = {
  isSaving: boolean;
  onSave: (config: RetroAchievementsConfig) => void;
};

export function RetroAchievementsCredentialsForm({
  isSaving,
  onSave,
}: RetroAchievementsCredentialsFormProps) {
  const [username, setUsername] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);

  const handleOpenControlPanel = () => void window.util.openExternalLink(RA_CONTROL_PANEL_URL);
  const handleToggleShowApiKey = () => setShowApiKey((value) => !value);
  const handleSave = () => {
    if (!username || !apiKey) return;
    onSave({ username, apiKey });
  };

  return (
    <>
      <SettingRow title="Username" description="Your RetroAchievements username">
        <TextField
          aria-label="Username"
          className="w-full"
          size="sm"
          placeholder="Enter your username"
          value={username}
          onChange={setUsername}
        />
      </SettingRow>
      <SettingRow
        title="API Key"
        description={
          <Button variant="link" className="h-auto p-0" onPress={handleOpenControlPanel}>
            Get your API key here
          </Button>
        }
      >
        <AriaTextField
          aria-label="API Key"
          className="w-full"
          type={showApiKey ? 'text' : 'password'}
          value={apiKey}
          onChange={setApiKey}
        >
          <InputGroup size="sm">
            <InputGroupInput placeholder="Enter your API key" />
            <InputGroupAddon align="inline-end">
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                onPress={handleToggleShowApiKey}
              >
                <Icon icon={showApiKey ? IconEyeOff : IconEye} size="sm" />
              </Button>
            </InputGroupAddon>
          </InputGroup>
        </AriaTextField>
      </SettingRow>
      <SettingRow>
        <Button
          size="sm"
          isPending={isSaving}
          isDisabled={!username || !apiKey}
          onPress={handleSave}
        >
          Save RetroAchievements
        </Button>
      </SettingRow>
    </>
  );
}
