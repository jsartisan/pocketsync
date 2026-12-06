import { useMemo } from 'react';

import type { FilterField, FilterOption } from './types';

const matches = (options: FilterOption[], query: string) => {
  const search = query.trim().toLowerCase();
  if (!search) return options;
  return options.filter((option) =>
    option.label.toLowerCase().includes(search),
  );
};

/** A field's options narrowed to the labels that contain the current query. */
export function useFilterOptions(
  field: FilterField | null,
  query: string,
): FilterOption[] {
  const source = field?.options;
  return useMemo(() => matches(source ?? [], query), [query, source]);
}
