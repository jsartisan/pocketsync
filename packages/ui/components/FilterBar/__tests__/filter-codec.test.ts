import { describe, expect, it } from 'vitest';

import type { AppliedFilter, FilterField } from '../types';

import {
  decodeFilters,
  encodeFilters,
  formatFilterValues,
} from '../filter-codec';

const filters: AppliedFilter[] = [
  { fieldId: 'status', operator: 'is', values: ['ACTIVE', 'DRAFT'] },
  { fieldId: 'vendor', operator: 'isNot', values: ['Hydrogen Vendor'] },
];

describe('encodeFilters / decodeFilters', () => {
  it('round-trips filters through a URL-safe string', () => {
    const encoded = encodeFilters(filters);

    expect(encoded).toBe(
      'status:is:ACTIVE,DRAFT;vendor:isNot:Hydrogen%20Vendor',
    );
    expect(decodeFilters(encoded)).toEqual(filters);
  });

  it('round-trips values containing the separators', () => {
    const tricky: AppliedFilter[] = [
      { fieldId: 'tag', operator: 'is', values: ['a,b', 'c;d', 'e:f'] },
    ];

    expect(decodeFilters(encodeFilters(tricky))).toEqual(tricky);
  });

  it('drops filters with no values instead of encoding an empty clause', () => {
    expect(
      encodeFilters([{ fieldId: 'status', operator: 'is', values: [] }]),
    ).toBe('');
  });

  it('returns an empty list for missing input', () => {
    expect(decodeFilters(undefined)).toEqual([]);
    expect(decodeFilters('')).toEqual([]);
  });

  it.each([
    ['unknown operator', 'status:matches:ACTIVE'],
    ['missing values', 'status:is:'],
    ['missing field', ':is:ACTIVE'],
    ['not a clause', 'status'],
    ['malformed escape', 'status:is:%E0%A4%A'],
  ])('skips a clause with %s rather than throwing', (_label, clause) => {
    expect(decodeFilters(clause)).toEqual([]);
  });

  it('keeps the valid clauses around a malformed one', () => {
    expect(decodeFilters('status:matches:ACTIVE;tag:is:Snow')).toEqual([
      { fieldId: 'tag', operator: 'is', values: ['Snow'] },
    ]);
  });
});

describe('formatFilterValues', () => {
  const field: FilterField = {
    id: 'status',
    label: 'Status',
    editor: 'multiSelect',
    options: [
      { id: 'ACTIVE', label: 'Active' },
      { id: 'DRAFT', label: 'Draft' },
    ],
  };

  it('joins the option labels, comma-separated', () => {
    expect(formatFilterValues(field, ['ACTIVE', 'DRAFT'])).toBe(
      'Active, Draft',
    );
  });

  it('falls back to the raw value when the option is unknown', () => {
    expect(formatFilterValues(field, ['ARCHIVED'])).toBe('ARCHIVED');
  });

  it('falls back to the raw values when the field has no options', () => {
    const openField: FilterField = {
      id: 'vendor',
      label: 'Vendor',
      editor: 'multiSelect',
    };

    expect(formatFilterValues(openField, ['Hydrogen Vendor'])).toBe(
      'Hydrogen Vendor',
    );
  });

  it('uses labels captured from an editor when the field has no options', () => {
    const openField: FilterField = {
      id: 'organization',
      label: 'Organization',
      editor: 'multiSelect',
    };

    expect(
      formatFilterValues(openField, ['org-1', 'org-2'], { 'org-1': 'Acme' }),
    ).toBe('Acme, org-2');
  });

  it('uses the field formatter when one is given', () => {
    const counted: FilterField = {
      ...field,
      formatValues: (values) => `${values.length} selected`,
    };

    expect(formatFilterValues(counted, ['ACTIVE', 'DRAFT'])).toBe('2 selected');
  });
});
