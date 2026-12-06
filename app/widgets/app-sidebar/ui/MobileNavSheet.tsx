import type { ReactNode } from 'react';
import { IconX } from '@tabler/icons-react';
import { Icon } from 'ui/components/Icon';
import { Modal } from 'ui/components/Modal';
import { Button } from 'ui/components/Button';
import { Dialog, DialogHeader, DialogTitle } from 'ui/components/Dialog';

import { mobileNavActions } from '../model/mobile-nav-store';

export type MobileNavSheetProps = {
  title: string;
  isOpen: boolean;
  children: ReactNode;
};

/** A bottom sheet opened from the mobile tab bar. */
export function MobileNavSheet({ title, isOpen, children }: MobileNavSheetProps) {
  const handleOpenChange = (open: boolean) => {
    if (!open) mobileNavActions.close();
  };

  return (
    <Modal isOpen={isOpen} onOpenChange={handleOpenChange}>
      <Dialog className="flex flex-col gap-3 p-0 pb-3">
        <DialogHeader className="flex-row items-center justify-between px-4 pt-3">
          <DialogTitle>{title}</DialogTitle>
          <Button variant="ghost" size="icon" aria-label="Close" onPress={mobileNavActions.close}>
            <Icon icon={IconX} size="sm" />
          </Button>
        </DialogHeader>
        {children}
      </Dialog>
    </Modal>
  );
}
