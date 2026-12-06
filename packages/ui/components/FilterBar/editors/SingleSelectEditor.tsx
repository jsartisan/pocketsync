'use client';

import type { FilterEditorProps } from '../types';

import { FilterOptionList } from '../FilterOptionList';
import { useFilterOptions } from '../use-filter-options';

export function SingleSelectEditor({
  field,
  onCommit,
  query,
  values,
}: FilterEditorProps) {
  const options = useFilterOptions(field, query);

  return (
    <FilterOptionList
      options={options}
      isLoading={false}
      emptyLabel={field.emptyLabel ?? 'No options available'}
      selectionMode="single"
      selectedKeys={values}
      onSelectionChange={(next) => onCommit(next.slice(0, 1), options)}
    />
  );
}
