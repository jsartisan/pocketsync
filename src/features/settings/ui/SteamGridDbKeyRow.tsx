import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconTrash } from '@tabler/icons-react';
import { TextField as AriaTextField } from 'react-aria-components';
import { InputGroup, InputGroupAddon, InputGroupInput } from 'ui/components/InputGroup';

import {
  useSteamGridDbKeySourceQuery,
  useRemoveSteamGridDbKeyMutation,
  useSetSteamGridDbKeyMutation,
} from '@/entities/settings/hooks/useSteamGridDbKey';

import { SettingRow } from './SettingRow';

const STEAMGRIDDB_API_PAGE = 'https://www.steamgriddb.com/profile/preferences/api';

export function SteamGridDbKeyRow() {
  const { data: keySource } = useSteamGridDbKeySourceQuery();
  const setKey = useSetSteamGridDbKeyMutation();
  const removeKey = useRemoveSteamGridDbKeyMutation();
  const [apiKey, setApiKey] = useState('');

  const handleOpenApiPage = () => void window.util.openExternalLink(STEAMGRIDDB_API_PAGE);
  const handleSave = () => setKey.mutate(apiKey, { onSuccess: () => setApiKey('') });
  const handleRemove = () => removeKey.mutate();

  const description = (
    <>
      Adds Steam library art (cover, wide capsule, hero, logo and icon) to each download, for games
      you add to Steam on a Steam Deck.{' '}
      {keySource === 'built-in'
        ? 'Uses the key built into Pocketsync. You can enter your own instead. '
        : null}
      <Button variant="link" className="h-auto p-0" onPress={handleOpenApiPage}>
        Get a free API key
      </Button>
    </>
  );

  if (keySource === 'user') {
    return (
      <SettingRow title="SteamGridDB" description={description}>
        <Button
          size="sm"
          variant="secondary"
          isPending={removeKey.isPending}
          onPress={handleRemove}
        >
          <Icon icon={IconTrash} size="sm" />
          Remove key
        </Button>
      </SettingRow>
    );
  }

  return (
    <SettingRow title="SteamGridDB" description={description}>
      <AriaTextField
        aria-label="SteamGridDB API key"
        className="w-full"
        type="password"
        value={apiKey}
        onChange={setApiKey}
      >
        <InputGroup size="sm">
          <InputGroupInput placeholder="API key" />
          <InputGroupAddon align="inline-end">
            <Button
              variant="ghost"
              size="xs"
              isPending={setKey.isPending}
              isDisabled={!apiKey.trim()}
              onPress={handleSave}
            >
              Save
            </Button>
          </InputGroupAddon>
        </InputGroup>
      </AriaTextField>
    </SettingRow>
  );
}
