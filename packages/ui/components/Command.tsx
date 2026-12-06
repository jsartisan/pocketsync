'use client';

import React from 'react';
import { IconSearch } from '@tabler/icons-react';
import {
  Autocomplete,
  Header,
  Input,
  ListBox,
  ListBoxItem,
  ListBoxItemProps,
  ListBoxProps,
  ListBoxSection,
  SearchField,
  useFilter,
} from 'react-aria-components';

import { Icon } from './Icon';
import { cn } from '../lib/utils';

/**
 * A command list, anchored wherever it is put.
 *
 * `CommandMenu` is the same idea nailed to a modal; this is the composable
 * form, so a button can open one in a popover. `Autocomplete` is what makes
 * the keyboard work: arrows move the highlight while focus stays in the
 * field, and Enter takes the top match without arrowing to it first.
 *
 * Do not wrap it in a `Dialog` — the dialog's focus scope takes the focus the
 * input asked for, and the typing-first behaviour dies with it.
 */
export function Command({
  children,
  className,
  inputValue,
  onInputChange,
}: {
  children: React.ReactNode;
  className?: string;
  /** What is typed in the field, for a caller that acts on it, such as offering to create it. */
  inputValue?: string;
  onInputChange?: (value: string) => void;
}) {
  const { contains } = useFilter({ sensitivity: 'base' });
  return (
    <div className={cn('flex flex-col', className)}>
      <Autocomplete
        filter={contains}
        inputValue={inputValue}
        onInputChange={onInputChange}
      >
        {children}
      </Autocomplete>
    </div>
  );
}

export function CommandInput({
  autoFocus,
  label = 'Search',
  placeholder,
}: {
  autoFocus?: boolean;
  /** Accessible name for the field. */
  label?: string;
  placeholder?: string;
}) {
  // React's `autoFocus` fires on mount, and the overlay this usually opens in
  // moves focus after that — so the field ends up unfocused however loudly it
  // asked. Two frames puts this last, after the overlay has settled.
  const focusAfterOverlay = React.useCallback(
    (node: HTMLInputElement | null) => {
      if (!node || !autoFocus) return;
      let frame = 0;
      const outer = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => node.focus());
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(frame);
      };
    },
    [autoFocus],
  );

  return (
    <SearchField
      aria-label={label}
      className="border-border flex items-center gap-2 border-b px-3"
    >
      <Icon
        icon={IconSearch}
        size="sm"
        className="text-muted-foreground shrink-0"
      />
      <Input
        ref={focusAfterOverlay}
        autoFocus={autoFocus}
        placeholder={placeholder}
        className="placeholder:text-muted-foreground h-10 flex-1 bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:appearance-none"
      />
    </SearchField>
  );
}

export function CommandList({
  children,
  label = 'Results',
  onAction,
  renderEmptyState,
}: {
  children: React.ReactNode;
  label?: string;
  /**
   * Fires for the chosen item. It belongs here rather than on the item: with
   * the field holding focus, Enter is delivered to the list, and an item's
   * own handler would only ever run for the mouse.
   */
  onAction?: ListBoxProps<object>['onAction'];
  renderEmptyState?: ListBoxProps<object>['renderEmptyState'];
}) {
  return (
    <ListBox
      aria-label={label}
      selectionMode="none"
      onAction={onAction}
      renderEmptyState={renderEmptyState}
      className="flex max-h-80 flex-col gap-px overflow-y-auto p-1 outline-none"
    >
      {children}
    </ListBox>
  );
}

export function CommandEmpty({ children }: { children: React.ReactNode }) {
  return <p className="text-muted-foreground p-3 text-sm">{children}</p>;
}

export function CommandGroup({
  children,
  heading,
}: {
  children: React.ReactNode;
  heading?: string;
}) {
  return (
    <ListBoxSection className="mb-1 flex flex-col gap-px last:mb-0">
      {heading ? (
        <Header className="text-muted-foreground px-2 py-1.5 text-xs font-medium">
          {heading}
        </Header>
      ) : null}
      {children}
    </ListBoxSection>
  );
}

export function CommandItem({
  children,
  className,
  ...props
}: Omit<ListBoxItemProps, 'className'> & { className?: string }) {
  return (
    <ListBoxItem
      {...props}
      className={cn(
        'data-focused:bg-accent data-focus-visible:bg-accent flex cursor-pointer items-center gap-2.5 rounded-md p-1.5 text-sm outline-none',
        className,
      )}
    >
      {children}
    </ListBoxItem>
  );
}
