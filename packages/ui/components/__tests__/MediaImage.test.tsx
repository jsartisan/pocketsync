import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import { MediaImage } from '../MediaImage';

describe('MediaImage', () => {
  it('does not pulse when the mounted img is already loaded', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(
      true,
    );
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(
      100,
    );

    render(<MediaImage src="/cached.png" alt="Cached image" />);

    expect(screen.getByRole('img', { name: 'Cached image' })).not.toHaveClass(
      'animate-pulse',
    );
  });

  it('does not pulse when src switches to an image that is already loaded', () => {
    const complete = vi
      .spyOn(HTMLImageElement.prototype, 'complete', 'get')
      .mockReturnValue(false);

    const { rerender } = render(<MediaImage src="/slow.png" alt="Swap" />);
    expect(screen.getByRole('img', { name: 'Swap' })).toHaveClass(
      'animate-pulse',
    );

    complete.mockReturnValue(true);
    rerender(<MediaImage src="/cached.png" alt="Swap" />);
    expect(screen.getByRole('img', { name: 'Swap' })).not.toHaveClass(
      'animate-pulse',
    );
  });
});
