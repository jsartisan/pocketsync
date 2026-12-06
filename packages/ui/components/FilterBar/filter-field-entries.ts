import type { AppliedFilter, FilterField, FilterOperator } from './types';

export interface FilterFieldEntry {
  key: string;
  field: FilterField;
  operator: FilterOperator;
  label: string;
}

export const entryKey = (fieldId: string, operator: FilterOperator) =>
  `${fieldId}:${operator}`;

export function buildFieldEntries(
  fields: FilterField[],
  filters: AppliedFilter[],
  query: string,
): FilterFieldEntry[] {
  const applied = new Set(filters.map((filter) => filter.fieldId));
  const search = query.trim().toLowerCase();

  return fields
    .filter((field) => !applied.has(field.id))
    .flatMap<FilterFieldEntry>((field) => {
      const rows: FilterFieldEntry[] = [
        {
          key: entryKey(field.id, 'is'),
          field,
          operator: 'is',
          label: field.label,
        },
      ];

      if (search && field.operators?.includes('isNot')) {
        rows.push({
          key: entryKey(field.id, 'isNot'),
          field,
          operator: 'isNot',
          label: `${field.label} is not`,
        });
      }

      return rows;
    })
    .filter((entry) => !search || entry.label.toLowerCase().includes(search));
}

export function upsertFilter(
  filters: AppliedFilter[],
  filter: AppliedFilter,
): AppliedFilter[] {
  if (!filter.values.length) {
    return filters.filter((item) => item.fieldId !== filter.fieldId);
  }

  return filters.some((item) => item.fieldId === filter.fieldId)
    ? filters.map((item) => (item.fieldId === filter.fieldId ? filter : item))
    : [...filters, filter];
}
