import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';

import { DataTablePagination } from '../DataTable';

describe('DataTablePagination', () => {
  it('renders nothing when there is a single page', () => {
    const { container } = render(
      <DataTablePagination page={1} pageCount={1} onPageChange={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the item range label from page + pageSize + totalItems', () => {
    render(
      <DataTablePagination
        page={1}
        pageCount={12}
        totalItems={240}
        pageSize={20}
        onPageChange={() => {}}
      />,
    );
    expect(screen.getByText('1–20 of 240')).toBeInTheDocument();
  });

  it('clamps the range end to the total on the last page', () => {
    render(
      <DataTablePagination
        page={12}
        pageCount={12}
        totalItems={225}
        pageSize={20}
        onPageChange={() => {}}
      />,
    );
    expect(screen.getByText('221–225 of 225')).toBeInTheDocument();
  });

  it('marks the current page button and disables the boundary jumps', () => {
    render(
      <DataTablePagination
        page={1}
        pageCount={12}
        totalItems={240}
        pageSize={20}
        onPageChange={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('button', { name: 'First page' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Last page' }),
    ).not.toBeDisabled();
  });
});
