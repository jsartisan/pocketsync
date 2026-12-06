'use client';

import type { AppliedFilter, FilterField } from './types';

import { FilterToken } from './FilterToken';
import { formatFilterValues, operatorLabels } from './filter-codec';

interface FilterTokenListProps {
  fields: FilterField[];
  filters: AppliedFilter[];
  optionLabels?: Record<string, string>;
  onEdit: (fieldId: string) => void;
  onRemove: (fieldId: string) => void;
}

export function FilterTokenList({
  fields,
  filters,
  onEdit,
  onRemove,
  optionLabels,
}: FilterTokenListProps) {
  return (
    <>
      {filters.map((filter) => {
        const field = fields.find((item) => item.id === filter.fieldId);
        if (!field) return null;

        return (
          <FilterToken
            key={filter.fieldId}
            label={`${field.label} ${operatorLabels[filter.operator]}`}
            value={formatFilterValues(field, filter.values, optionLabels)}
            onEdit={() => onEdit(filter.fieldId)}
            onRemove={() => onRemove(filter.fieldId)}
          />
        );
      })}
    </>
  );
}
