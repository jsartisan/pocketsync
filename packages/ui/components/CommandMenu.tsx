'use client';

import React from 'react';
import { tv } from 'tailwind-variants';
import { IconChevronRight, IconSearch } from '@tabler/icons-react';
import {
  Autocomplete,
  AutocompleteProps,
  Button as RACButton,
  Header,
  Input,
  ListBox,
  ListBoxItem,
  ListBoxItemProps,
  ListBoxProps,
  ListBoxSection,
  SearchField,
} from 'react-aria-components';

import { Icon } from './Icon';
import { Modal } from './Modal';
import { Dialog } from './Dialog';
import { cn } from '../lib/utils';

interface CommandMenuProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Controlled query so the consumer can reset it on close. */
  inputValue: string;
  onInputValueChange: (value: string) => void;
  /**
   * Decides which items survive the current query. Render every item as a
   * child and let this hide the rest — filtering here is what makes the top
   * match highlight itself, so Enter works without arrowing down first.
   */
  filter: NonNullable<AutocompleteProps['filter']>;
  /** Accessible name for both the dialog and the search field. */
  label: string;
  placeholder?: string;
  /** A tag shown before the text, such as the page being searched. */
  leading?: React.ReactNode;
  /** Backspace in an empty field, e.g. to take the `leading` tag off. */
  onBackspaceWhenEmpty?: () => void;
  children: React.ReactNode;
  className?: string;
}

/**
 * Command palette shell: a modal with a search field wired to a list via
 * react-aria's `Autocomplete`, so arrow keys move through results while focus
 * stays in the input and Enter activates the highlighted item.
 */
export function CommandMenu({
  children,
  className,
  filter,
  inputValue,
  isOpen,
  label,
  leading,
  onBackspaceWhenEmpty,
  onInputValueChange,
  onOpenChange,
  placeholder,
}: CommandMenuProps) {
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      className={cn('w-full max-w-lg overflow-hidden', className)}
    >
      <Dialog aria-label={label} className="overflow-hidden p-0">
        <Autocomplete
          filter={filter}
          inputValue={inputValue}
          onInputChange={onInputValueChange}
        >
          <SearchField
            aria-label={label}
            className="border-border flex items-center gap-2 border-b px-3"
          >
            <Icon
              icon={IconSearch}
              size="sm"
              className="text-muted-foreground shrink-0"
            />
            {leading}
            <Input
              autoFocus
              placeholder={placeholder}
              onKeyDown={(event) => {
                if (event.key === 'Backspace' && inputValue === '') {
                  onBackspaceWhenEmpty?.();
                }
              }}
              className="placeholder:text-muted-foreground h-11 flex-1 bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:appearance-none"
            />
          </SearchField>
          {children}
        </Autocomplete>
      </Dialog>
    </Modal>
  );
}

interface CommandMenuListProps {
  label: string;
  onAction: NonNullable<ListBoxProps<object>['onAction']>;
  renderEmptyState?: ListBoxProps<object>['renderEmptyState'];
  children: React.ReactNode;
}

export function CommandMenuList({
  children,
  label,
  onAction,
  renderEmptyState,
}: CommandMenuListProps) {
  return (
    <ListBox
      aria-label={label}
      selectionMode="none"
      onAction={onAction}
      renderEmptyState={renderEmptyState}
      className="flex max-h-80 flex-col gap-px overflow-y-auto p-2 outline-none"
    >
      {children}
    </ListBox>
  );
}

interface CommandMenuSectionProps {
  title: string;
  /**
   * Makes the title row pressable (Claude-desktop's "Recents ›"). Reached by
   * pointer or Tab — the arrow keys stay on the results.
   */
  onTitlePress?: () => void;
  /** Rotates the title chevron to point down. Only used with `onTitlePress`. */
  titleExpanded?: boolean;
  children: React.ReactNode;
}

export function CommandMenuSection({
  children,
  onTitlePress,
  title,
  titleExpanded = false,
}: CommandMenuSectionProps) {
  return (
    <ListBoxSection className="mb-1 flex flex-col gap-px last:mb-0">
      <Header className="text-muted-foreground px-2 py-1.5 text-xs font-medium">
        {onTitlePress ? (
          <RACButton
            onPress={onTitlePress}
            className="hover:text-foreground focus-visible:ring-ring -mx-1 flex cursor-pointer items-center gap-0.5 rounded px-1 outline-none focus-visible:ring-2"
          >
            {title}
            <Icon
              icon={IconChevronRight}
              size="xxs"
              className={titleExpanded ? 'rotate-90' : undefined}
            />
          </RACButton>
        ) : (
          title
        )}
      </Header>
      {children}
    </ListBoxSection>
  );
}

const commandMenuItemStyles = tv({
  base: 'group flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm outline-none select-none',
  variants: {
    isFocused: { true: 'bg-accent text-accent-foreground' },
    isHovered: { true: 'bg-accent text-accent-foreground' },
    isDisabled: { true: 'pointer-events-none opacity-50' },
  },
});

interface CommandMenuItemProps extends Omit<
  ListBoxItemProps,
  'children' | 'className'
> {
  icon?: React.ElementType;
  children: React.ReactNode;
}

export function CommandMenuItem({
  children,
  icon,
  ...props
}: CommandMenuItemProps) {
  return (
    <ListBoxItem {...props} className={commandMenuItemStyles}>
      {icon ? (
        <Icon
          icon={icon}
          size="sm"
          className="text-muted-foreground shrink-0"
        />
      ) : null}
      <span className="flex-1 truncate">{children}</span>
    </ListBoxItem>
  );
}
