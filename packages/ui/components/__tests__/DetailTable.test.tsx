import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import { DetailTable } from '../DetailTable';

describe('DetailTable', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders rows that share a label without a duplicate key warning', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    render(
      <DetailTable
        rows={[
          { label: 'Inspiration', value: 'first.png' },
          { label: 'Inspiration', value: 'second.png' },
        ]}
      />,
    );

    expect(screen.getAllByText('Inspiration')).toHaveLength(2);
    expect(screen.getByText('first.png')).toBeInTheDocument();
    expect(screen.getByText('second.png')).toBeInTheDocument();
    expect(
      consoleError.mock.calls.some((args) =>
        args.some((arg) => String(arg).includes('same key')),
      ),
    ).toBe(false);
  });
});
