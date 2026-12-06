'use client';

import type { FilterEditorProps } from '../types';

import { FilterOptionList } from '../FilterOptionList';

export function TextEditor({
  field,
  onCommit,
  query,
  values,
}: FilterEditorProps) {
  const term = query.trim();
  const current = values[0] ?? '';
  const candidate = term || current;

  return (
    <FilterOptionList
      options={candidate ? [{ id: candidate, label: `“${candidate}”` }] : []}
      isLoading={false}
      emptyLabel={field.emptyLabel ?? 'Type to filter'}
      selectionMode="single"
      selectedKeys={current ? [current] : []}
      onSelectionChange={(next) => onCommit(next.slice(0, 1))}
    />
  );
}
