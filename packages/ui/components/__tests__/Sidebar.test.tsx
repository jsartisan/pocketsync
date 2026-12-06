import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SidebarProvider, useSidebar } from '../Sidebar';

const STORAGE_KEY = 'sidebar_state';

function Consumer() {
  const { state, toggleSidebar } = useSidebar();
  return (
    <button type="button" onClick={toggleSidebar}>
      {state}
    </button>
  );
}

function renderProvider(defaultOpen = true) {
  return render(
    <SidebarProvider defaultOpen={defaultOpen}>
      <Consumer />
    </SidebarProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  // jsdom has no matchMedia; useIsMobile subscribes to it on mount.
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
});

describe('SidebarProvider persistence', () => {
  it('restores the collapsed state from localStorage on mount', () => {
    window.localStorage.setItem(STORAGE_KEY, 'false');

    renderProvider(true);

    expect(screen.getByRole('button')).toHaveTextContent('collapsed');
  });

  it('restores the expanded state from localStorage over a collapsed default', () => {
    window.localStorage.setItem(STORAGE_KEY, 'true');

    renderProvider(false);

    expect(screen.getByRole('button')).toHaveTextContent('expanded');
  });

  it('falls back to defaultOpen when nothing is stored', () => {
    renderProvider(false);

    expect(screen.getByRole('button')).toHaveTextContent('collapsed');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists the toggled state and reads it back on the next mount', () => {
    const { unmount } = renderProvider(true);

    act(() => screen.getByRole('button').click());

    expect(screen.getByRole('button')).toHaveTextContent('collapsed');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('false');

    unmount();
    renderProvider(true);

    expect(screen.getByRole('button')).toHaveTextContent('collapsed');
  });

  it('still toggles when localStorage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });

    renderProvider(true);

    act(() => screen.getByRole('button').click());

    expect(screen.getByRole('button')).toHaveTextContent('collapsed');
  });
});
