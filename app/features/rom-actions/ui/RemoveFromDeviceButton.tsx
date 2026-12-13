import { useState } from 'react';
import { IconTrash } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';
import { ConfirmDialog } from 'ui/components/ConfirmDialog';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';

import { pluralize } from '@/utils/string.utils';
import { thisDeviceName } from '@/shared/lib/this-device';
import { useRemoveInstalledRomsMutation } from '@/entities/rom/hooks/useRomMutations';

export type RemoveFromDeviceButtonProps = {
  romIds: string[];
  isDisabled: boolean;
  onRemoved: () => void;
};

/** Deletes this device's copies of the selected games. The library keeps them. */
export function RemoveFromDeviceButton({
  romIds,
  isDisabled,
  onRemoved,
}: RemoveFromDeviceButtonProps) {
  const removeInstalled = useRemoveInstalledRomsMutation();
  const [isOpen, setIsOpen] = useState(false);
  const count = romIds.length;
  const games = `${count} ${pluralize(count, 'game')}`;
  const device = thisDeviceName();

  const handleOpen = () => setIsOpen(true);
  const handleOpenChange = (open: boolean) => {
    if (!removeInstalled.isPending) setIsOpen(open);
  };
  const handleConfirm = () =>
    removeInstalled.mutate(romIds, {
      onSuccess: (removed) => {
        if (removed === 0) return;
        toast.success(`Removed ${removed} ${pluralize(removed, 'game')} from this ${device}.`);
      },
      onSettled: () => {
        setIsOpen(false);
        onRemoved();
      },
    });

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        className="self-start"
        isDisabled={isDisabled}
        isPending={removeInstalled.isPending}
        onPress={handleOpen}
      >
        <Icon icon={IconTrash} size="xs" />
        Remove from this {device}
      </Button>
      <ConfirmDialog
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        title={`Remove ${games} from this ${device}?`}
        description="Their saves go to the library first. The library keeps the games, so you can install them again."
        confirmLabel="Remove"
        isPending={removeInstalled.isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
