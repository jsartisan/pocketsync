'use client';

import type { FocusEvent, KeyboardEvent, ReactNode } from 'react';

import { IconSearch } from '@tabler/icons-react';
import { useCallback, useEffectEvent, useMemo, useRef } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { Autocomplete, Input, TextField } from 'react-aria-components';

import type { AppliedFilter, FilterEditorRegistry, FilterField } from './types';

import { Icon } from '../Icon';
import { cn } from '../../lib/utils';
import { useDocumentEvent } from '../../hooks/useGlobalEvent';
import { useFilterBar } from './use-filter-bar';
import { FilterBarClear } from './FilterBarClear';
import { FilterTokenList } from './FilterTokenList';
import { FilterBarPopover } from './FilterBarPopover';
import { defaultFilterEditors } from './editors/registry';

const filterBarStyles = tv({
  slots: {
    field: 'flex min-w-0 flex-1 items-center gap-2 px-2',
    row: 'flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto',
    input:
      'placeholder:text-muted-foreground block w-full bg-transparent text-sm outline-none',
  },
  variants: {
    size: {
      default: { field: 'py-1', row: 'h-7', input: 'h-7' },
      sm: { field: 'h-7', row: 'h-6', input: 'h-6' },
    },
  },
  defaultVariants: { size: 'default' },
});

export interface FilterBarProps extends VariantProps<typeof filterBarStyles> {
  /** Everything the user may filter by. Applied fields drop out of the picker. */
  fields: FilterField[];
  filters: AppliedFilter[];
  onFiltersChange: (filters: AppliedFilter[]) => void;
  /** Controlled bar text, so the page can clear the bar itself. */
  search?: string;
  /** Text typed while the field picker is open — wire this to your free-text search. */
  onSearchChange?: (search: string) => void;
  /** Extra value editors, merged over the defaults and keyed by `FilterField.editor`. */
  editors?: FilterEditorRegistry;
  /** Left slot — a saved-view switcher, a scope select, anything. */
  scope?: ReactNode;
  /** Right slot, outside the field — column picker, sort, Save. */
  actions?: ReactNode;
  placeholder?: string;
  label?: string;
  className?: string;
}

/**
 * Search-and-filter bar: applied filters as tokens and one caret that opens
 * either the field picker or a field's value editor. Controlled — hold
 * `filters` in the URL (see `encodeFilters`) or in state and pass it back.
 */
export function FilterBar({
  actions,
  className,
  editors,
  fields,
  filters,
  label = 'Search and filter',
  onFiltersChange,
  onSearchChange,
  placeholder = 'Search and filter',
  scope,
  search,
  size,
}: FilterBarProps) {
  const styles = filterBarStyles({ size });
  const bar = useFilterBar({
    fields,
    filters,
    onFiltersChange,
    onSearchChange,
    search,
  });
  const triggerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const editorRegistry = useMemo(
    () => ({ ...defaultFilterEditors, ...editors }),
    [editors],
  );

  const { close, mode } = bar;
  const isOpen = mode !== 'closed';

  /**
   * Dismiss on any press outside the bar. Blur alone is not enough: pressable
   * content (a media tile, a row) calls `preventDefault` on pointer-down to
   * manage its own focus, so the input never blurs and no `focusout` fires.
   * Capture phase, so a handler that stops propagation cannot trap the popover
   * open either.
   */
  useDocumentEvent(
    'pointerdown',
    (event) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      close();
    },
    { enabled: isOpen, capture: true },
  );

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next) return;
    if (
      triggerRef.current?.contains(next) ||
      popoverRef.current?.contains(next)
    ) {
      return;
    }
    close();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Backspace' && !bar.query && filters.length) {
      event.preventDefault();
      bar.removeLastFilter();
    }
  };

  const { backToFields } = bar;
  const isEditing = mode === 'value';
  const activeFieldId = bar.activeField?.id ?? null;

  /**
   * Escape steps back to the field picker while editing values, and closes the
   * popover otherwise.
   *
   * Native listener in the capture phase, not an `onKeyDown` prop: react-aria's
   * Autocomplete forwards the keystroke to the option list, where
   * `useSelectableCollection` treats Escape as "clear the selection" — which
   * silently deletes the filter the user just built. Its handler runs before
   * any React one, so the event has to be stopped before it reaches the root.
   */
  const handleEscape = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (!isOpen || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (isEditing) backToFields();
    else close();
  });
  const attachTrigger = useCallback((node: HTMLDivElement) => {
    triggerRef.current = node;
    const listener = (event: globalThis.KeyboardEvent) => handleEscape(event);
    node.addEventListener('keydown', listener, true);
    return () => {
      node.removeEventListener('keydown', listener, true);
      triggerRef.current = null;
    };
  }, []);

  return (
    <div
      data-slot="filter-bar"
      className={cn('flex items-center gap-2', className)}
    >
      <div ref={attachTrigger} onBlur={handleBlur} className={styles.field()}>
        {scope}
        <Icon
          icon={IconSearch}
          size="sm"
          className="text-muted-foreground shrink-0"
        />

        <div className={styles.row()}>
          <FilterTokenList
            fields={fields}
            filters={filters}
            optionLabels={bar.optionLabels}
            onEdit={bar.editFilter}
            onRemove={bar.removeFilter}
          />
          {/*
           * Keyed per level. `useAutocomplete` remembers the virtually focused
           * option by DOM id and dispatches keys straight at it, so reusing one
           * instance across the picker and an editor aims every arrow key at
           * the row that just unmounted. A fresh instance per level keeps the
           * caret in the bar — as the spec has it — and the keys alive.
           */}
          <Autocomplete
            key={isEditing ? `value:${activeFieldId}` : 'fields'}
            inputValue={bar.query}
            onInputChange={bar.setQuery}
          >
            <TextField aria-label={label} className="min-w-24 flex-1">
              <Input
                autoFocus={isOpen}
                ref={inputRef}
                placeholder={filters.length ? '' : placeholder}
                onFocus={() => {
                  if (bar.mode === 'closed') bar.openFields();
                }}
                onKeyDown={handleKeyDown}
                className={styles.input()}
              />
            </TextField>
            <FilterBarPopover
              bar={bar}
              editors={editorRegistry}
              triggerRef={triggerRef}
              popoverRef={popoverRef}
            />
          </Autocomplete>
        </div>

        {filters.length || bar.query ? (
          <FilterBarClear onPress={bar.clearAll} />
        ) : null}
      </div>
      {actions}
    </div>
  );
}
