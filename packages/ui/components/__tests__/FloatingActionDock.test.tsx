import { act } from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FloatingActionDock } from '../FloatingActionDock';

const AFTER_EXIT_MS = 1000;

function renderDock(isOpen: boolean) {
  return render(
    <FloatingActionDock isOpen={isOpen} label="Unsaved changes">
      <button type="button">Save</button>
    </FloatingActionDock>,
  );
}

describe('FloatingActionDock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('leaves the DOM once the exit has played out', () => {
    const { rerender } = renderDock(true);
    expect(
      screen.getByRole('region', { name: 'Unsaved changes' }),
    ).toBeVisible();

    rerender(
      <FloatingActionDock isOpen={false} label="Unsaved changes">
        <button type="button">Save</button>
      </FloatingActionDock>,
    );
    expect(screen.getByLabelText('Unsaved changes')).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(AFTER_EXIT_MS));

    expect(screen.queryByLabelText('Unsaved changes')).toBeNull();
  });

  it('stays mounted when it reopens mid-exit', () => {
    const { rerender } = renderDock(true);

    rerender(
      <FloatingActionDock isOpen={false} label="Unsaved changes">
        <button type="button">Save</button>
      </FloatingActionDock>,
    );
    act(() => void vi.advanceTimersByTime(50));
    rerender(
      <FloatingActionDock isOpen label="Unsaved changes">
        <button type="button">Save</button>
      </FloatingActionDock>,
    );
    act(() => void vi.advanceTimersByTime(AFTER_EXIT_MS));

    expect(
      screen.getByRole('region', { name: 'Unsaved changes' }),
    ).toBeVisible();
  });

  // jsdom applies no stylesheet, so the shown state is only visible as the
  // class that carries full opacity. A dock stuck on the hidden state would
  // be mounted yet invisible.
  it('plays the enter transition through to shown when opened', () => {
    const { rerender } = renderDock(false);
    expect(screen.queryByLabelText('Unsaved changes')).toBeNull();

    rerender(
      <FloatingActionDock isOpen label="Unsaved changes">
        <button type="button">Save</button>
      </FloatingActionDock>,
    );

    expect(screen.getByRole('region', { name: 'Unsaved changes' })).toHaveClass(
      'opacity-100',
    );
  });

  it('shows again when it reopens mid-exit', () => {
    const { rerender } = renderDock(true);
    rerender(
      <FloatingActionDock isOpen={false} label="Unsaved changes">
        <button type="button">Save</button>
      </FloatingActionDock>,
    );
    expect(screen.getByLabelText('Unsaved changes')).toHaveClass('opacity-0');

    act(() => void vi.advanceTimersByTime(50));
    rerender(
      <FloatingActionDock isOpen label="Unsaved changes">
        <button type="button">Save</button>
      </FloatingActionDock>,
    );

    expect(screen.getByRole('region', { name: 'Unsaved changes' })).toHaveClass(
      'opacity-100',
    );
  });
});
