import type { AppliedFilter, FilterField, FilterOperator } from './types';

const CLAUSE_SEPARATOR = ';';
const PART_SEPARATOR = ':';
const VALUE_SEPARATOR = ',';

export const operatorLabels: Record<FilterOperator, string> = {
  is: 'is',
  isNot: 'is not',
};

function isOperator(value: string | undefined): value is FilterOperator {
  return value === 'is' || value === 'isNot';
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/**
 * Serializes filters into a single URL-safe param:
 * `status:is:ACTIVE,DRAFT;vendor:isNot:Hydrogen%20Vendor`.
 * Filters with no values are dropped — an empty filter is not a filter.
 */
export function encodeFilters(filters: AppliedFilter[]): string {
  return filters
    .filter((filter) => filter.values.length > 0)
    .map((filter) =>
      [
        filter.fieldId,
        filter.operator,
        filter.values.map(encodeURIComponent).join(VALUE_SEPARATOR),
      ].join(PART_SEPARATOR),
    )
    .join(CLAUSE_SEPARATOR);
}

/** Inverse of {@link encodeFilters}. Malformed clauses are skipped, never thrown on. */
export function decodeFilters(
  encoded: string | null | undefined,
): AppliedFilter[] {
  if (!encoded) return [];

  return encoded.split(CLAUSE_SEPARATOR).flatMap((clause) => {
    const [fieldId, operator, rawValues] = clause.split(PART_SEPARATOR);
    if (!fieldId || !isOperator(operator) || !rawValues) return [];

    const values = rawValues
      .split(VALUE_SEPARATOR)
      .filter(Boolean)
      .map(safeDecode)
      .filter((value): value is string => value !== null);

    return values.length ? [{ fieldId, operator, values }] : [];
  });
}

/**
 * Token value text. Labels come from the field's static options first, then
 * from `knownLabels` — what an async editor resolved while the user picked —
 * and fall back to the raw value so a token is never empty.
 */
export function formatFilterValues(
  field: FilterField,
  values: string[],
  knownLabels?: Record<string, string>,
): string {
  const options = field.options ?? [];
  if (field.formatValues) return field.formatValues(values, options);

  return values
    .map(
      (value) =>
        options.find((option) => option.id === value)?.label ??
        knownLabels?.[value] ??
        value,
    )
    .join(', ');
}
