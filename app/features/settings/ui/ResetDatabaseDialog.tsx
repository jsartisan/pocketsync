import { Modal } from 'ui/components/Modal';
import { Button } from 'ui/components/Button';
import { TextField } from 'ui/components/TextField';
import { Dialog, DialogHeader, DialogTitle } from 'ui/components/Dialog';

export type ResetDatabaseDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  confirmWord: string;
  confirmText: string;
  onConfirmTextChange: (value: string) => void;
  isPending: boolean;
  onConfirm: () => void;
};

export function ResetDatabaseDialog({
  isOpen,
  onOpenChange,
  confirmWord,
  confirmText,
  onConfirmTextChange,
  isPending,
  onConfirm,
}: ResetDatabaseDialogProps) {
  const handleCancel = () => onOpenChange(false);

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={!isPending}
      isKeyboardDismissDisabled={isPending}
    >
      <Dialog className="flex w-[34rem] max-w-full flex-col gap-4">
        <DialogHeader>
          <DialogTitle>Reset database</DialogTitle>
        </DialogHeader>
        <p className="text-sm leading-snug">
          This will delete all your ROM entries, playlists, devices, and settings from Pocketsync.
          We recommend exporting a backup first.
        </p>
        <TextField
          label={`Type ${confirmWord} to confirm`}
          placeholder={confirmWord}
          size="sm"
          value={confirmText}
          onChange={onConfirmTextChange}
          isDisabled={isPending}
          autoFocus
        />
        <div className="flex justify-end gap-3">
          <Button variant="outline" size="sm" isDisabled={isPending} onPress={handleCancel}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            isPending={isPending}
            isDisabled={isPending || confirmText !== confirmWord}
            onPress={onConfirm}
          >
            Delete and Restart
          </Button>
        </div>
      </Dialog>
    </Modal>
  );
}
