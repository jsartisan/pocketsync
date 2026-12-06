'use client';

import { tv } from 'tailwind-variants';
import { ListBox, ListBoxItem } from 'react-aria-components';

import type { FilterFieldEntry } from './filter-field-entries';

import { Kbd } from '../Kbd';
import { Icon } from '../Icon';

const rowStyles = tv({
  base: 'flex h-7 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm outline-none select-none',
  variants: {
    isFocused: { true: 'bg-muted' },
    isHovered: { true: 'bg-muted' },
    isDisabled: { true: 'pointer-events-none opacity-50' },
  },
});

interface FilterFieldListProps {
  entries: FilterFieldEntry[];
  onSelect: (key: string) => void;
}

export function FilterFieldList({ entries, onSelect }: FilterFieldListProps) {
  return (
    <ListBox
      aria-label="Add filter"
      items={entries}
      selectionMode="none"
      onAction={(key) => onSelect(String(key))}
      className="max-h-80 overflow-y-auto outline-none"
    >
      {(entry) => (
        <ListBoxItem
          id={entry.key}
          textValue={entry.label}
          className={rowStyles}
        >
          {({ isFocused }) => (
            <>
              {entry.field.icon ? (
                <Icon
                  icon={entry.field.icon}
                  size="sm"
                  className="text-muted-foreground shrink-0"
                />
              ) : null}
              <span className="flex-1 truncate">{entry.label}</span>
              {isFocused ? <Kbd size="sm">⏎ Enter</Kbd> : null}
            </>
          )}
        </ListBoxItem>
      )}
    </ListBox>
  );
}
