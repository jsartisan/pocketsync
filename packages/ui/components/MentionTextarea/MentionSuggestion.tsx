import { forwardRef, useImperativeHandle, useState, useCallback } from 'react';

import type { MentionItem } from './types';

export interface SuggestionListRef {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

interface SuggestionListProps {
  items: MentionItem[];
  command: (item: MentionItem) => void;
  /** The character the list opened on, shown before each label. */
  trigger?: string;
}

export const SuggestionList = forwardRef<
  SuggestionListRef,
  SuggestionListProps
>(function SuggestionList({ command, items, trigger = '@' }, ref) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [prevItems, setPrevItems] = useState(items);
  if (items !== prevItems) {
    setPrevItems(items);
    setSelectedIndex(0);
  }

  const selectItem = useCallback(
    (index: number) => {
      const item = items[index];
      if (item) command(item);
    },
    [items, command],
  );

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowUp') {
        setSelectedIndex((i) => (i + items.length - 1) % items.length);
        return true;
      }
      if (event.key === 'ArrowDown') {
        setSelectedIndex((i) => (i + 1) % items.length);
        return true;
      }
      if (event.key === 'Enter') {
        selectItem(selectedIndex);
        return true;
      }
      return false;
    },
  }));

  if (items.length === 0) return null;

  return (
    <div className="bg-popover text-popover-foreground border-border z-50 max-h-64 overflow-y-auto rounded-md border shadow-md">
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          ref={
            index === selectedIndex
              ? (row) => row?.scrollIntoView({ block: 'nearest' })
              : undefined
          }
          className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm ${
            index === selectedIndex
              ? 'bg-accent text-accent-foreground'
              : 'hover:bg-accent/50'
          }`}
          onClick={() => selectItem(index)}
        >
          {item.imageUrl && (
            <img
              src={item.imageUrl}
              alt=""
              className="size-8 shrink-0 rounded object-cover"
            />
          )}
          <span>
            {trigger}
            {item.label}
          </span>
        </button>
      ))}
    </div>
  );
});
