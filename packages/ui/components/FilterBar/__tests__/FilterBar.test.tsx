import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import type { AppliedFilter, FilterField } from '../types';

import { FilterBar } from '../FilterBar';

const FIELDS: FilterField[] = [
  {
    id: 'status',
    label: 'Status',
    editor: 'multiSelect',
    operators: ['is', 'isNot'],
    options: [
      { id: 'ACTIVE', label: 'Active' },
      { id: 'DRAFT', label: 'Draft' },
    ],
  },
  { id: 'tag', label: 'Tag', editor: 'singleSelect', options: [] },
];

function renderBar(filters: AppliedFilter[] = []) {
  const onFiltersChange = vi.fn();
  render(
    <FilterBar
      fields={FIELDS}
      filters={filters}
      onFiltersChange={onFiltersChange}
    />,
  );
  return { onFiltersChange };
}

describe('FilterBar', () => {
  it('mounts with the field picker closed and no clear button', () => {
    renderBar();

    expect(
      screen.getByPlaceholderText('Search and filter'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Clear all filters' }),
    ).not.toBeInTheDocument();
  });

  it('opens the field picker on focus, listing the unapplied fields', () => {
    renderBar();

    fireEvent.focus(screen.getByPlaceholderText('Search and filter'));

    expect(screen.getByRole('option', { name: /Status/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Tag/ })).toBeInTheDocument();
  });

  it('closes the popover when focus leaves the bar', () => {
    renderBar();

    const input = screen.getByPlaceholderText('Search and filter');
    fireEvent.focus(input);
    expect(screen.getByRole('option', { name: /Status/ })).toBeInTheDocument();

    // react-aria does not dismiss non-modal popovers on outside press, so this
    // is the only thing standing between the user and a popover that never shuts.
    fireEvent.focusOut(input, { relatedTarget: document.body });

    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('closes on a press outside the bar, even when nothing blurs', () => {
    renderBar();

    fireEvent.focus(screen.getByPlaceholderText('Search and filter'));
    expect(screen.getByRole('option', { name: /Status/ })).toBeInTheDocument();

    // Pressable content (media tiles, table rows) preventDefaults pointer-down
    // to keep its own focus, so no blur ever arrives. Dismissal cannot depend
    // on one.
    fireEvent.pointerDown(document.body);

    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('stays open when the press lands inside the popover', () => {
    renderBar();

    fireEvent.focus(screen.getByPlaceholderText('Search and filter'));
    const option = screen.getByRole('option', { name: /Status/ });

    fireEvent.pointerDown(option);

    expect(screen.getByRole('option', { name: /Status/ })).toBeInTheDocument();
  });

  it('walks the value options with the arrow keys and commits with Enter', () => {
    const { onFiltersChange } = renderBar();

    const input = screen.getByPlaceholderText('Search and filter');
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyUp(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyUp(input, { key: 'Enter' });

    const valueCaret = screen.getByRole('textbox');
    fireEvent.keyDown(valueCaret, { key: 'ArrowDown' });
    fireEvent.keyUp(valueCaret, { key: 'ArrowDown' });
    fireEvent.keyDown(valueCaret, { key: 'Enter' });
    fireEvent.keyUp(valueCaret, { key: 'Enter' });

    expect(onFiltersChange).toHaveBeenCalledWith([
      { fieldId: 'status', operator: 'is', values: ['ACTIVE'] },
    ]);
  });

  it('offers a way back to the field list that keeps the applied filter', () => {
    renderBar([{ fieldId: 'status', operator: 'is', values: ['ACTIVE'] }]);

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Status is Active filter' }),
    );
    expect(screen.getByRole('option', { name: 'Active' })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Back to filters from Status' }),
    );

    expect(screen.getByRole('option', { name: /Tag/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Edit Status is Active filter' }),
    ).toBeInTheDocument();
  });

  it('steps back to the field list on Escape, then closes, keeping the filter', () => {
    const { onFiltersChange } = renderBar([
      { fieldId: 'status', operator: 'is', values: ['ACTIVE'] },
    ]);

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Status is Active filter' }),
    );
    expect(screen.getByRole('option', { name: 'Active' })).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
    expect(screen.getByRole('option', { name: /Tag/ })).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(onFiltersChange).not.toHaveBeenCalled();
  });

  it('keeps the popover open while focus moves inside the bar', () => {
    renderBar([{ fieldId: 'status', operator: 'is', values: ['ACTIVE'] }]);

    const input = screen.getByRole('textbox');
    fireEvent.focus(input);

    const token = screen.getByRole('button', {
      name: 'Remove Status is filter',
    });
    fireEvent.focusOut(input, { relatedTarget: token });

    expect(screen.getByRole('option', { name: /Tag/ })).toBeInTheDocument();
  });

  it('swaps the picker for the field’s value editor once a field is chosen', () => {
    renderBar();

    const input = screen.getByPlaceholderText('Search and filter');
    fireEvent.focus(input);
    // Arrow keys are forwarded from the input to the popover list by Autocomplete.
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyUp(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyUp(input, { key: 'Enter' });

    expect(screen.getByRole('option', { name: 'Active' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Draft' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'is not' })).toBeInTheDocument();
  });

  it('renders an applied filter as a label/value token', () => {
    renderBar([{ fieldId: 'status', operator: 'isNot', values: ['ACTIVE'] }]);

    expect(
      screen.getByRole('button', { name: 'Edit Status is not Active filter' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remove Status is not filter' }),
    ).toBeInTheDocument();
  });

  it('drops the trailing filter on Backspace with an empty input', () => {
    const filters: AppliedFilter[] = [
      { fieldId: 'status', operator: 'is', values: ['ACTIVE'] },
      { fieldId: 'tag', operator: 'is', values: ['Snow'] },
    ];
    const { onFiltersChange } = renderBar(filters);

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Backspace' });

    expect(onFiltersChange).toHaveBeenCalledWith([filters[0]]);
  });

  it('leaves the filters alone when Backspace edits typed text', () => {
    const filters: AppliedFilter[] = [
      { fieldId: 'status', operator: 'is', values: ['ACTIVE'] },
    ];
    const { onFiltersChange } = renderBar(filters);

    const input = screen.getByRole('textbox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'ta' } });
    fireEvent.keyDown(input, { key: 'Backspace' });

    expect(onFiltersChange).not.toHaveBeenCalled();
  });

  it('hides the field picker while no field matches the typed text', () => {
    renderBar();

    const input = screen.getByPlaceholderText('Search and filter');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'zzz' } });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByText('No filters match')).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'tag' } });

    expect(screen.getByRole('option', { name: /Tag/ })).toBeInTheDocument();
  });
});
