import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

import { Command, CommandInput } from '../Command';

function renderInOverlay(autoFocus: boolean) {
  render(
    <>
      <button type="button">Overlay</button>
      <Command>
        <CommandInput autoFocus={autoFocus} label="Search skills" />
      </Command>
    </>,
  );
  // The overlay a command list opens in moves focus once it has mounted.
  screen.getByRole('button', { name: 'Overlay' }).focus();
}

const nextFrames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    ),
  );

describe('CommandInput', () => {
  it('takes focus back after the overlay settles when it asks for autoFocus', async () => {
    renderInOverlay(true);

    await waitFor(() =>
      expect(
        screen.getByRole('searchbox', { name: 'Search skills' }),
      ).toHaveFocus(),
    );
  });

  it('leaves focus where the overlay put it without autoFocus', async () => {
    renderInOverlay(false);

    await nextFrames();

    expect(screen.getByRole('button', { name: 'Overlay' })).toHaveFocus();
  });
});
