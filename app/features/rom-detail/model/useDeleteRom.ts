import { useState } from 'react';
import { toast } from 'ui/components/Toast';

import type { Rom } from '@/types/rom';
import type { DeleteRomDialogProps } from '@/entities/rom/ui/DeleteRomDialog';
import { useRemoveRomsMutation } from '@/entities/rom/hooks/useRomMutations';

/** The confirm-then-delete flow for one ROM: call `open`, and spread `dialogProps` on a DeleteRomDialog. */
export function useDeleteRom(rom: Rom | undefined, onDeleted: () => void) {
  const removeRoms = useRemoveRomsMutation();
  const [isOpen, setIsOpen] = useState(false);
  const name = rom?.displayName || 'Unknown';

  const handleConfirm = (deleteFromDisk: boolean) => {
    if (!rom) return;
    removeRoms.mutate(
      { ids: [rom.id], deleteFile: deleteFromDisk },
      {
        onSuccess: (removed) => {
          if (removed === 0) return;
          toast.success('Deleted', {
            description: deleteFromDisk
              ? `Deleted ${name} and its files`
              : `Removed ${name} from library`,
          });
          onDeleted();
        },
        onSettled: () => setIsOpen(false),
      }
    );
  };

  const dialogProps: DeleteRomDialogProps = {
    isOpen,
    onOpenChange: setIsOpen,
    title: 'Delete ROM',
    message: `Remove "${name}" from your library?`,
    loading: removeRoms.isPending,
    onConfirm: handleConfirm,
  };

  return { open: () => setIsOpen(true), deleting: removeRoms.isPending, dialogProps };
}
