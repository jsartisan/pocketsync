import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

import { Modal } from '../Modal';
import { Button } from '../Button';
import { Dialog, DialogTitle } from '../Dialog';

// jsdom has no Web Animations API. While a modal exits, Chrome can report a
// stray transition next to the exit animation and cancel it mid-way.
function stubExitAnimations() {
  Object.defineProperty(Element.prototype, 'getAnimations', {
    configurable: true,
    value(this: Element) {
      if (!this.hasAttribute('data-exiting')) return [];
      const aborted = Promise.reject(new DOMException('', 'AbortError'));
      // Only some callers await it; the rest would leave an unhandled rejection.
      aborted.catch(() => {});
      return [{ finished: aborted }, { finished: Promise.resolve() }];
    },
  });
}

function Harness() {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <Modal isOpen={isOpen} onOpenChange={setIsOpen}>
      <Dialog>
        <DialogTitle>Add memory</DialogTitle>
        <Button onPress={() => setIsOpen(false)}>Save</Button>
      </Dialog>
    </Modal>
  );
}

describe('Modal', () => {
  afterEach(() => {
    delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
  });

  it('unmounts after closing when a transition is cancelled during the exit animation', async () => {
    stubExitAnimations();
    render(<Harness />);

    act(() => screen.getByRole('button', { name: 'Save' }).click());

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
