import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { ImageViewer } from '../ImageViewer';

function Harness() {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <ImageViewer
      src="shot.webp"
      alt="The skills page"
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
    />
  );
}

function level() {
  return screen.getByRole('button', { name: 'Reset zoom' }).textContent;
}

describe('ImageViewer', () => {
  it('shows the picture fitted, in a dialog named after it', () => {
    render(<Harness />);

    expect(
      screen.getByRole('dialog', { name: 'The skills page' }),
    ).toBeTruthy();
    expect(screen.getByRole('img', { name: 'The skills page' })).toBeTruthy();
    expect(level()).toBe('100%');
  });

  it('zooms with the pill and resets from the level button', () => {
    render(<Harness />);

    act(() => screen.getByRole('button', { name: 'Zoom in' }).click());
    expect(level()).toBe('150%');
    expect(screen.getByRole('img').style.transform).toContain('scale(1.5)');

    act(() => screen.getByRole('button', { name: 'Reset zoom' }).click());
    expect(level()).toBe('100%');
  });

  it('zooms with the keyboard', () => {
    render(<Harness />);

    fireEvent.keyDown(window, { key: '=' });
    fireEvent.keyDown(window, { key: '=' });
    expect(level()).toBe('200%');
    fireEvent.keyDown(window, { key: '-' });
    expect(level()).toBe('150%');
    fireEvent.keyDown(window, { key: '0' });
    expect(level()).toBe('100%');
  });

  it('toggles zoom when the picture is clicked, without closing', () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('img'));
    expect(level()).toBe('250%');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('closes from the close button', () => {
    render(<Harness />);

    act(() => screen.getByRole('button', { name: 'Close image' }).click());
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
