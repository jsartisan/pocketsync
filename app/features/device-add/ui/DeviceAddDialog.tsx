import { Modal } from 'ui/components/Modal';
import { Dialog } from 'ui/components/Dialog';

import type { StorageDevice } from '@/types/device';

import { DeviceAddForm } from './DeviceAddForm';

export type DeviceAddDialogProps = {
  storageDevice: StorageDevice | null;
  isOpen: boolean;
  onClose: () => void;
};

export function DeviceAddDialog({ storageDevice, isOpen, onClose }: DeviceAddDialogProps) {
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  return (
    <Modal isOpen={isOpen} onOpenChange={handleOpenChange} className="w-[50vw]">
      <Dialog>
        {storageDevice ? <DeviceAddForm storageDevice={storageDevice} onCancel={onClose} /> : null}
      </Dialog>
    </Modal>
  );
}
