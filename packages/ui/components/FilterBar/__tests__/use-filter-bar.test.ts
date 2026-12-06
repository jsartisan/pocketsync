import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import type { AppliedFilter, FilterField } from '../types';

import { useFilterBar } from '../use-filter-bar';

const FIELDS: FilterField[] = [
  {
    id: 'status',
    label: 'Status',
    editor: 'multiSelect',
    operators: ['is', 'isNot'],
    options: [
      { id: 'ACTIVE', label: 'Active' },
      { id: 'DRAFT', label: 'Draft' },
    ],
  },
  { id: 'tag', label: 'Tag', editor: 'singleSelect' },
];

function useHarness(onSearchChange?: (search: string) => void) {
  const [filters, setFilters] = useState<AppliedFilter[]>([]);
  const bar = useFilterBar({
    fields: FIELDS,
    filters,
    onFiltersChange: setFilters,
    onSearchChange,
  });
  return { bar, filters };
}

function useControlledHarness() {
  const [filters, setFilters] = useState<AppliedFilter[]>([]);
  const [search, setSearch] = useState('');
  const bar = useFilterBar({
    fields: FIELDS,
    filters,
    onFiltersChange: setFilters,
    search,
    onSearchChange: setSearch,
  });
  return { bar, search };
}

function labelsOf(entries: { label: string }[]) {
  return entries.map((entry) => entry.label);
}

describe('useFilterBar', () => {
  it('offers every field once, without operator variants, until the user types', () => {
    const { result } = renderHook(() => useHarness());

    expect(labelsOf(result.current.bar.fieldEntries)).toEqual([
      'Status',
      'Tag',
    ]);
  });

  it('surfaces negated variants only while typing, and only where declared', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.setQuery('ta'));

    expect(labelsOf(result.current.bar.fieldEntries)).toEqual([
      'Status',
      'Status is not',
      'Tag',
    ]);
  });

  it('drops applied fields from the picker', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.selectEntry('status:is'));
    act(() => result.current.bar.applyValues(['ACTIVE']));

    expect(labelsOf(result.current.bar.fieldEntries)).toEqual(['Tag']);
  });

  it('opens the value editor with the picked operator and clears the typed text', () => {
    const onSearchChange = vi.fn();
    const { result } = renderHook(() => useHarness(onSearchChange));

    act(() => result.current.bar.setQuery('sta'));
    act(() => result.current.bar.selectEntry('status:isNot'));

    expect(result.current.bar.mode).toBe('value');
    expect(result.current.bar.activeField?.id).toBe('status');
    expect(result.current.bar.activeOperator).toBe('isNot');
    expect(result.current.bar.query).toBe('');
    expect(onSearchChange).toHaveBeenLastCalledWith('');
  });

  it('reports typed text as a search only while the field picker is open', () => {
    const onSearchChange = vi.fn();
    const { result } = renderHook(() => useHarness(onSearchChange));

    act(() => result.current.bar.setQuery('tag'));
    expect(onSearchChange).toHaveBeenCalledWith('tag');

    act(() => result.current.bar.selectEntry('tag:is'));
    onSearchChange.mockClear();

    act(() => result.current.bar.setQuery('snow'));
    expect(onSearchChange).not.toHaveBeenCalled();
    expect(result.current.bar.query).toBe('snow');
  });

  it('narrows a value editor by typed text when the search is controlled', () => {
    const { result } = renderHook(() => useControlledHarness());

    act(() => result.current.bar.setQuery('ta'));
    expect(result.current.search).toBe('ta');
    expect(result.current.bar.query).toBe('ta');

    act(() => result.current.bar.selectEntry('tag:is'));
    act(() => result.current.bar.setQuery('snow'));

    expect(result.current.bar.query).toBe('snow');
    expect(result.current.search).toBe('');
  });

  it('steps back to the picker without losing what is applied', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.selectEntry('status:is'));
    act(() => result.current.bar.applyValues(['ACTIVE']));
    act(() => result.current.bar.setQuery('act'));
    act(() => result.current.bar.backToFields());

    expect(result.current.bar.mode).toBe('fields');
    expect(result.current.bar.activeField).toBeNull();
    expect(result.current.bar.query).toBe('');
    expect(result.current.filters).toEqual([
      { fieldId: 'status', operator: 'is', values: ['ACTIVE'] },
    ]);
  });

  it('upserts values in place and removes the filter once emptied', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.selectEntry('status:is'));
    act(() => result.current.bar.applyValues(['ACTIVE']));
    act(() => result.current.bar.applyValues(['ACTIVE', 'DRAFT']));

    expect(result.current.filters).toEqual([
      { fieldId: 'status', operator: 'is', values: ['ACTIVE', 'DRAFT'] },
    ]);
    expect(result.current.bar.mode).toBe('value');

    act(() => result.current.bar.applyValues([]));
    expect(result.current.filters).toEqual([]);
  });

  it('hands the user back to the field picker after a commit', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.selectEntry('tag:is'));
    act(() => result.current.bar.commitValues(['Snow']));

    expect(result.current.filters).toEqual([
      { fieldId: 'tag', operator: 'is', values: ['Snow'] },
    ]);
    expect(result.current.bar.mode).toBe('fields');
  });

  it('rewrites an applied filter when the operator changes', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.selectEntry('status:is'));
    act(() => result.current.bar.applyValues(['ACTIVE']));
    act(() => result.current.bar.changeOperator('isNot'));

    expect(result.current.filters).toEqual([
      { fieldId: 'status', operator: 'isNot', values: ['ACTIVE'] },
    ]);
  });

  it('reopens an applied filter with its values and operator', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.setQuery('status'));
    act(() => result.current.bar.selectEntry('status:isNot'));
    act(() => result.current.bar.applyValues(['DRAFT']));
    act(() => result.current.bar.close());
    act(() => result.current.bar.editFilter('status'));

    expect(result.current.bar.mode).toBe('value');
    expect(result.current.bar.activeValues).toEqual(['DRAFT']);
    expect(result.current.bar.activeOperator).toBe('isNot');
  });

  it('remembers the labels an editor resolved, so async tokens do not show raw ids', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.selectEntry('tag:is'));
    act(() =>
      result.current.bar.commitValues(
        ['org-uuid-1'],
        [
          { id: 'org-uuid-1', label: 'Acme' },
          { id: 'org-uuid-2', label: 'Globex' },
        ],
      ),
    );

    expect(result.current.bar.optionLabels['org-uuid-1']).toBe('Acme');
    expect(result.current.bar.optionLabels['org-uuid-2']).toBe('Globex');
  });

  it('drops the trailing filter on removeLastFilter and no-ops when empty', () => {
    const { result } = renderHook(() => useHarness());

    act(() => result.current.bar.selectEntry('status:is'));
    act(() => result.current.bar.applyValues(['ACTIVE']));
    act(() => result.current.bar.selectEntry('tag:is'));
    act(() => result.current.bar.commitValues(['Snow']));

    act(() => result.current.bar.removeLastFilter());
    expect(result.current.filters.map((filter) => filter.fieldId)).toEqual([
      'status',
    ]);

    act(() => result.current.bar.removeLastFilter());
    act(() => result.current.bar.removeLastFilter());
    expect(result.current.filters).toEqual([]);
  });

  it('clears every filter, the query and the search, then reopens the picker', () => {
    const onSearchChange = vi.fn();
    const { result } = renderHook(() => useHarness(onSearchChange));

    act(() => result.current.bar.selectEntry('status:is'));
    act(() => result.current.bar.applyValues(['ACTIVE']));
    act(() => result.current.bar.close());
    act(() => result.current.bar.clearAll());

    expect(result.current.filters).toEqual([]);
    expect(result.current.bar.query).toBe('');
    expect(result.current.bar.mode).toBe('fields');
    expect(onSearchChange).toHaveBeenLastCalledWith('');
  });
});
