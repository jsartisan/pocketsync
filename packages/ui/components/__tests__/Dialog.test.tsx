import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';

import { Modal } from '../Modal';
import { Dialog, DialogTitle } from '../Dialog';

describe('DialogTitle', () => {
  it('names a dialog that no trigger opened', () => {
    render(
      <Modal isOpen>
        <Dialog>
          <DialogTitle>Add memory</DialogTitle>
        </Dialog>
      </Modal>,
    );

    expect(screen.getByRole('dialog', { name: 'Add memory' })).toBeVisible();
  });
});
