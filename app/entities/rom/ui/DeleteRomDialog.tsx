import { useState } from 'react';
import { Checkbox } from 'ui/components/Checkbox';
import { ConfirmDialog } from 'ui/components/ConfirmDialog';

export type DeleteRomDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  message: string;
  loading: boolean;
  onConfirm: (deleteFromDisk: boolean) => void;
};

export function DeleteRomDialog({
  isOpen,
  onOpenChange,
  title,
  message,
  loading,
  onConfirm,
}: DeleteRomDialogProps) {
  const [deleteFromDisk, setDeleteFromDisk] = useState(false);
  const [wasOpen, setWasOpen] = useState(isOpen);

  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (!isOpen) setDeleteFromDisk(false);
  }

  const handleOpenChange = (open: boolean) => {
    if (!loading) onOpenChange(open);
  };
  const handleConfirm = () => onConfirm(deleteFromDisk);

  return (
    <ConfirmDialog
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title={title}
      description={message}
      confirmLabel="Delete"
      isPending={loading}
      onConfirm={handleConfirm}
    >
      <Checkbox isSelected={deleteFromDisk} isDisabled={loading} onChange={setDeleteFromDisk}>
        <span className="text-sm">Also delete from disk</span>
      </Checkbox>
    </ConfirmDialog>
  );
}
