import { useCallback, useMemo, useState } from 'react';

import type {
  AppliedFilter,
  FilterField,
  FilterOperator,
  FilterOption,
} from './types';

import { buildFieldEntries, upsertFilter } from './filter-field-entries';

export type FilterBarMode = 'closed' | 'fields' | 'value';

export interface UseFilterBarOptions {
  fields: FilterField[];
  filters: AppliedFilter[];
  onFiltersChange: (filters: AppliedFilter[]) => void;
  /** Controlled bar text. Omit for uncontrolled. */
  search?: string;
  /** The typed text while the field picker is open — wire to free-text search. */
  onSearchChange?: (search: string) => void;
}

/**
 * State machine behind the filter bar: which popover the one caret is driving,
 * what is being edited, and every mutation of the applied filter set.
 *
 * One filter per field — applied fields drop out of the picker, and clicking a
 * token edits it in place.
 */
export function useFilterBar({
  fields,
  filters,
  onFiltersChange,
  onSearchChange,
  search,
}: UseFilterBarOptions) {
  const [mode, setMode] = useState<FilterBarMode>('closed');
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  const [draftOperator, setDraftOperator] = useState<FilterOperator>('is');
  const [internalQuery, setInternalQuery] = useState('');
  const [optionLabels, setOptionLabels] = useState<Record<string, string>>({});

  const isControlled = search !== undefined;
  // A value editor narrows its own options; only the field picker's text is
  // the caller's search.
  const query = mode === 'value' ? internalQuery : (search ?? internalQuery);

  const activeField =
    fields.find((field) => field.id === activeFieldId) ?? null;
  const activeFilter =
    filters.find((filter) => filter.fieldId === activeFieldId) ?? null;
  const activeOperator = activeFilter?.operator ?? draftOperator;

  const setQuery = useCallback(
    (next: string) => {
      if (mode === 'value' || !isControlled) setInternalQuery(next);
      if (mode !== 'value') onSearchChange?.(next);
    },
    [isControlled, mode, onSearchChange],
  );

  const clearQuery = useCallback(() => {
    setInternalQuery('');
    onSearchChange?.('');
  }, [onSearchChange]);

  const fieldEntries = useMemo(
    () => buildFieldEntries(fields, filters, query),
    [fields, filters, query],
  );

  const applyValues = useCallback(
    (values: string[], options?: FilterOption[]) => {
      if (!activeFieldId) return;
      if (options?.length) {
        setOptionLabels((current) => ({
          ...current,
          ...Object.fromEntries(
            options.map((option) => [option.id, option.label]),
          ),
        }));
      }
      onFiltersChange(
        upsertFilter(filters, {
          fieldId: activeFieldId,
          operator: activeOperator,
          values,
        }),
      );
    },
    [activeFieldId, activeOperator, filters, onFiltersChange],
  );

  const backToFields = useCallback(() => {
    setActiveFieldId(null);
    clearQuery();
    setMode('fields');
  }, [clearQuery]);

  return {
    mode,
    query,
    setQuery,
    fieldEntries,
    activeField,
    activeOperator,
    activeValues: activeFilter?.values ?? [],
    optionLabels,

    openFields: useCallback(() => setMode('fields'), []),
    close: useCallback(() => setMode('closed'), []),
    /** Step back to the picker — Escape from an editor, so the next filter is one key away. */
    backToFields,

    selectEntry: useCallback(
      (key: string) => {
        const entry = fieldEntries.find((item) => item.key === key);
        if (!entry) return;
        setActiveFieldId(entry.field.id);
        setDraftOperator(entry.operator);
        clearQuery();
        setMode('value');
      },
      [clearQuery, fieldEntries],
    ),

    /** Clicking a token reopens its editor with the current values. */
    editFilter: useCallback(
      (fieldId: string) => {
        const filter = filters.find((item) => item.fieldId === fieldId);
        setActiveFieldId(fieldId);
        setDraftOperator(filter?.operator ?? 'is');
        setMode('value');
      },
      [filters],
    ),

    changeOperator: useCallback(
      (operator: FilterOperator) => {
        setDraftOperator(operator);
        if (activeFilter) {
          onFiltersChange(upsertFilter(filters, { ...activeFilter, operator }));
        }
      },
      [activeFilter, filters, onFiltersChange],
    ),

    applyValues,

    /** Single-select: write the values, then hand the user back to the picker. */
    commitValues: useCallback(
      (values: string[], options?: FilterOption[]) => {
        applyValues(values, options);
        setActiveFieldId(null);
        clearQuery();
        setMode('fields');
      },
      [applyValues, clearQuery],
    ),

    removeFilter: useCallback(
      (fieldId: string) => {
        onFiltersChange(filters.filter((filter) => filter.fieldId !== fieldId));
      },
      [filters, onFiltersChange],
    ),

    /** Backspace on an empty caret drops the trailing token (Shopify no-ops here). */
    removeLastFilter: useCallback(() => {
      if (filters.length) onFiltersChange(filters.slice(0, -1));
    }, [filters, onFiltersChange]),

    clearAll: useCallback(() => {
      onFiltersChange([]);
      setActiveFieldId(null);
      clearQuery();
      setMode('fields');
    }, [clearQuery, onFiltersChange]),
  };
}

export type UseFilterBarResult = ReturnType<typeof useFilterBar>;
