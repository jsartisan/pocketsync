'use client';

import type {
  FilterEditorRegistry,
  FilterField,
  FilterOperator,
  FilterOption,
} from './types';

import { FilterEmptyRow } from './FilterEmptyRow';
import { FilterValueHeader } from './FilterValueHeader';
import { FilterOperatorFooter } from './FilterOperatorFooter';

interface FilterValueEditorProps {
  field: FilterField;
  values: string[];
  query: string;
  operator: FilterOperator;
  editors: FilterEditorRegistry;
  onBack: () => void;
  onChange: (values: string[], options?: FilterOption[]) => void;
  onCommit: (values: string[], options?: FilterOption[]) => void;
  onOperatorChange: (operator: FilterOperator) => void;
}

export function FilterValueEditor({
  editors,
  field,
  onBack,
  onChange,
  onCommit,
  onOperatorChange,
  operator,
  query,
  values,
}: FilterValueEditorProps) {
  const Editor = editors[field.editor];

  if (!Editor) {
    return (
      <>
        <FilterValueHeader label={field.label} onBack={onBack} />
        <FilterEmptyRow>
          No editor registered for “{field.editor}”
        </FilterEmptyRow>
      </>
    );
  }

  return (
    <>
      <FilterValueHeader label={field.label} onBack={onBack} />
      <Editor
        field={field}
        values={values}
        query={query}
        onChange={onChange}
        onCommit={onCommit}
      />
      <FilterOperatorFooter
        operators={field.operators ?? ['is']}
        value={operator}
        onChange={onOperatorChange}
      />
    </>
  );
}
