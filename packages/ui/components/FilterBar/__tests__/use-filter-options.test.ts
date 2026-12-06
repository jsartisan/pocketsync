import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';

import type { FilterField, FilterOption } from '../types';

import { useFilterOptions } from '../use-filter-options';

const OPTIONS: FilterOption[] = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Beta' },
];

const staticField: FilterField = {
  id: 'letters',
  label: 'Letters',
  editor: 'multiSelect',
  options: OPTIONS,
};

describe('useFilterOptions', () => {
  it('filters options by label, case-insensitively', () => {
    const { rerender, result } = renderHook(
      ({ query }) => useFilterOptions(staticField, query),
      { initialProps: { query: '' } },
    );

    expect(result.current).toHaveLength(2);

    rerender({ query: 'BET' });
    expect(result.current).toEqual([{ id: 'b', label: 'Beta' }]);
  });

  it('lists nothing for a field without options', () => {
    const { result } = renderHook(() =>
      useFilterOptions({ id: 'free', label: 'Free', editor: 'text' }, 'a'),
    );

    expect(result.current).toEqual([]);
  });
});
