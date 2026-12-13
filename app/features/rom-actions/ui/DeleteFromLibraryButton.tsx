import { useState } from 'react';
import { IconTrash } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';

import { pluralize } from '@/utils/string.utils';
import { thisDeviceName } from '@/shared/lib/this-device';
import { DeleteRomDialog } from '@/entities/rom/ui/DeleteRomDialog';
import { useRemoveRomsMutation } from '@/entities/rom/hooks/useRomMutations';

export type DeleteFromLibraryButtonProps = {
  romIds: string[];
  isDisabled: boolean;
  onDeleted: () => void;
};

/** Removes the selected games from the library, and their files too when the user ticks it. */
export function DeleteFromLibraryButton({
  romIds,
  isDisabled,
  onDeleted,
}: DeleteFromLibraryButtonProps) {
  const removeRoms = useRemoveRomsMutation();
  const [isOpen, setIsOpen] = useState(false);
  const count = romIds.length;
  const games = `${count} ${pluralize(count, 'game')}`;

  const handleOpen = () => setIsOpen(true);
  const handleConfirm = (deleteFromDisk: boolean) =>
    removeRoms.mutate(
      { ids: romIds, deleteFile: deleteFromDisk },
      {
        onSuccess: (removed) => {
          if (removed === 0) return;
          const removedGames = `${removed} ${pluralize(removed, 'game')}`;
          toast.success('Deleted', {
            description: deleteFromDisk
              ? `Deleted ${removedGames} and their files.`
              : `Removed ${removedGames} from the library. The files are still on the drive.`,
          });
        },
        onSettled: () => {
          setIsOpen(false);
          onDeleted();
        },
      }
    );

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        className="self-start"
        isDisabled={isDisabled}
        isPending={removeRoms.isPending}
        onPress={handleOpen}
      >
        <Icon icon={IconTrash} size="xs" />
        Delete
      </Button>
      <DeleteRomDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={`Delete ${games}?`}
        message={`They leave the library, and copies installed on this ${thisDeviceName()} go too, after their saves reach the library.`}
        loading={removeRoms.isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
