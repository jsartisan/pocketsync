'use client';

import type { FilterEditorProps } from '../types';

import { FilterOptionList } from '../FilterOptionList';
import { useFilterOptions } from '../use-filter-options';

export function MultiSelectEditor({
  field,
  onChange,
  query,
  values,
}: FilterEditorProps) {
  const options = useFilterOptions(field, query);

  return (
    <FilterOptionList
      options={options}
      isLoading={false}
      emptyLabel={field.emptyLabel ?? 'No options available'}
      selectionMode="multiple"
      selectedKeys={values}
      onSelectionChange={(next) => onChange(next, options)}
    />
  );
}
