import { Modal } from 'ui/components/Modal';
import { Dialog } from 'ui/components/Dialog';

import { NetworkDeviceForm } from './NetworkDeviceForm';

export type NetworkDeviceDialogProps = {
  isOpen: boolean;
  onClose: () => void;
};

export function NetworkDeviceDialog({ isOpen, onClose }: NetworkDeviceDialogProps) {
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  return (
    <Modal isOpen={isOpen} onOpenChange={handleOpenChange} className="w-[50vw]">
      <Dialog>{isOpen ? <NetworkDeviceForm onCancel={onClose} /> : null}</Dialog>
    </Modal>
  );
}
