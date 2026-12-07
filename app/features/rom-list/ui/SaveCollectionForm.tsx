import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconPlaylistAdd } from '@tabler/icons-react';
import { TextField } from 'ui/components/TextField';
import { useNavigate } from '@tanstack/react-router';

import { useCurrentShelf } from '@/entities/rom/hooks/useCurrentShelf';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { useUpdateAppSettingsMutation } from '@/entities/settings/hooks/useUpdateAppSettingsMutation';

import { collectionFilters, type RomListFilters } from '../model/rom-list-filters';

export type SaveCollectionFormProps = {
  filters: RomListFilters;
  onSaved: () => void;
};

/** Names the current filters and saves them as a smart collection, then opens it. */
export function SaveCollectionForm({ filters, onSaved }: SaveCollectionFormProps) {
  const navigate = useNavigate();
  const shelf = useCurrentShelf();
  const { data: settings } = useAppSettingsQuery();
  const updateSettings = useUpdateAppSettingsMutation();
  const [isNaming, setNaming] = useState(false);
  const [name, setName] = useState('');

  const handleStart = () => setNaming(true);
  const handleCancel = () => setNaming(false);
  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const collection = {
      id: crypto.randomUUID(),
      name: trimmed,
      filters: collectionFilters(filters),
    };
    updateSettings.mutate(
      { smartCollections: [...(settings?.smartCollections ?? []), collection] },
      {
        onSuccess: () => {
          onSaved();
          void navigate({
            to: '/$shelf/collections/$collectionId',
            params: { shelf, collectionId: collection.id },
          });
        },
      }
    );
  };

  if (!isNaming) {
    return (
      <Button variant="outline" size="sm" className="self-start" onPress={handleStart}>
        <Icon icon={IconPlaylistAdd} size="sm" />
        Save as collection
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <TextField
        label="Collection name"
        value={name}
        onChange={setName}
        autoFocus
        placeholder="SNES to play"
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onPress={handleCancel}>
          Cancel
        </Button>
        <Button
          size="sm"
          isDisabled={!name.trim()}
          isPending={updateSettings.isPending}
          onPress={handleSave}
        >
          Save
        </Button>
      </div>
    </div>
  );
}
