import { useState } from 'react';
import { Modal } from 'ui/components/Modal';
import { Dialog } from 'ui/components/Dialog';
import { Button } from 'ui/components/Button';
import { FloatingActionDock } from 'ui/components/FloatingActionDock';

import type { Shelf } from '@/entities/rom/model/shelf';
import { RomActionPanel } from '@/features/rom-actions/ui/RomActionPanel';

// The drawer is already the surface, so the panel drops its card chrome.
const DRAWER_PANEL = 'rounded-none border-0 bg-transparent shadow-none';

export type MobileSelectionProps = {
  shelf: Shelf;
  romIds: string[];
  isOpen: boolean;
  onDone: () => void;
  onDeleted: () => void;
};

/**
 * A phone's selection bar. The list stays in reach so more games can be tapped, and the actions
 * open in a drawer from the bar.
 */
export function MobileSelection({
  shelf,
  romIds,
  isOpen,
  onDone,
  onDeleted,
}: MobileSelectionProps) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const count = romIds.length;

  const handleOpenActions = () => setActionsOpen(true);
  const handleDone = () => {
    setActionsOpen(false);
    onDone();
  };
  const handleDeleted = () => {
    setActionsOpen(false);
    onDeleted();
  };

  return (
    <>
      <FloatingActionDock
        anchor="container"
        label={`${count} selected`}
        isOpen={isOpen}
        className="flex items-center gap-2 p-2 pl-4"
      >
        <span className="text-sm font-medium tabular-nums">{count} selected</span>
        <Button variant="ghost" size="sm" onPress={handleDone}>
          Cancel
        </Button>
        <Button size="sm" isDisabled={count === 0} onPress={handleOpenActions}>
          Actions
        </Button>
      </FloatingActionDock>
      <Modal isOpen={isOpen && actionsOpen && count > 0} onOpenChange={setActionsOpen}>
        <Dialog aria-label="Selected games" className="p-0">
          <RomActionPanel
            shelf={shelf}
            romIds={romIds}
            onDeleted={handleDeleted}
            className={DRAWER_PANEL}
          />
        </Dialog>
      </Modal>
    </>
  );
}
