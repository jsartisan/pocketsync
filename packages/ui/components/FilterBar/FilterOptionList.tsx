'use client';

import { tv } from 'tailwind-variants';
import { IconCheck } from '@tabler/icons-react';
import { ListBox, ListBoxItem, type Selection } from 'react-aria-components';

import type { FilterOption } from './types';

import { Icon } from '../Icon';
import { Skeleton } from '../Skeleton';
import { FilterEmptyRow } from './FilterEmptyRow';

const rowStyles = tv({
  base: 'flex h-7 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm outline-none select-none',
  variants: {
    isFocused: { true: 'bg-muted' },
    isHovered: { true: 'bg-muted' },
  },
});

const boxStyles = tv({
  base: 'grid size-4 shrink-0 place-content-center rounded-[4px] border shadow-xs',
  variants: {
    isSelected: {
      false: 'bg-card',
      true: 'bg-primary text-primary-foreground border-black/10',
    },
  },
});

interface FilterOptionListProps {
  options: FilterOption[];
  isLoading: boolean;
  emptyLabel: string;
  /** `multiple` draws checkbox squares and stays open; `single` marks with a ✓ and commits. */
  selectionMode: 'single' | 'multiple';
  selectedKeys: string[];
  onSelectionChange: (values: string[]) => void;
}

/** `'all'` comes from a select-all keystroke — it means every option, not none. */
function toValues(selection: Selection, options: FilterOption[]): string[] {
  return selection === 'all'
    ? options.map((option) => option.id)
    : Array.from(selection, String);
}

export function FilterOptionList({
  emptyLabel,
  isLoading,
  onSelectionChange,
  options,
  selectedKeys,
  selectionMode,
}: FilterOptionListProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-1 p-1">
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-5 w-full" />
        ))}
      </div>
    );
  }

  return (
    <ListBox
      aria-label="Filter values"
      items={options}
      selectionMode={selectionMode}
      selectedKeys={new Set(selectedKeys)}
      onSelectionChange={(selection) =>
        onSelectionChange(toValues(selection, options))
      }
      renderEmptyState={() => <FilterEmptyRow>{emptyLabel}</FilterEmptyRow>}
      className="max-h-72 overflow-y-auto outline-none"
    >
      {(option) => (
        <ListBoxItem
          id={option.id}
          textValue={option.label}
          className={rowStyles}
        >
          {({ isSelected }) => (
            <>
              {selectionMode === 'multiple' ? (
                <div className={boxStyles({ isSelected })}>
                  {isSelected ? (
                    <Icon icon={IconCheck} size="xs" className="text-current" />
                  ) : null}
                </div>
              ) : (
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {isSelected ? <Icon icon={IconCheck} size="xs" /> : null}
                </span>
              )}
              <span className="flex-1 truncate">{option.label}</span>
            </>
          )}
        </ListBoxItem>
      )}
    </ListBox>
  );
}
