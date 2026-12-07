import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { IconTrash } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';

import type { SmartCollection } from '@/types/settings';
import { useCurrentShelf } from '@/entities/rom/hooks/useCurrentShelf';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { useUpdateAppSettingsMutation } from '@/entities/settings/hooks/useUpdateAppSettingsMutation';

export type DeleteCollectionButtonProps = {
  collection: SmartCollection;
};

/** Deletes a smart collection, never its games, and goes back to the library. */
export function DeleteCollectionButton({ collection }: DeleteCollectionButtonProps) {
  const navigate = useNavigate();
  const shelf = useCurrentShelf();
  const { data: settings } = useAppSettingsQuery();
  const updateSettings = useUpdateAppSettingsMutation();

  const handleDelete = () =>
    updateSettings.mutate(
      {
        smartCollections: (settings?.smartCollections ?? []).filter(
          ({ id }) => id !== collection.id
        ),
      },
      {
        onSuccess: () => {
          toast.success(
            `Deleted the collection "${collection.name}". Its games stay in your library.`
          );
          void navigate({ to: '/$shelf', params: { shelf } });
        },
      }
    );

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Delete collection ${collection.name}`}
      isPending={updateSettings.isPending}
      onPress={handleDelete}
    >
      <Icon icon={IconTrash} size="sm" />
    </Button>
  );
}
