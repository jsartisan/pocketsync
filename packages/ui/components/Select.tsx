'use client';

import React from 'react';
import { IconChevronDown } from '@tabler/icons-react';
import {
  Select as AriaSelect,
  SelectProps as AriaSelectProps,
  composeRenderProps,
  SelectValue,
  ValidationResult,
  type ListBoxItemProps,
} from 'react-aria-components';

import { cn } from '../lib/utils';
import { Popover } from './Popover';
import { Button, ButtonProps } from './Button';
import { FieldDescription, FieldError, FieldLabel } from './Field';
import {
  DropdownItem,
  DropdownSection,
  DropdownSectionProps,
  ListBox,
} from './ListBox';

export interface SelectProps<T extends object> extends Omit<
  AriaSelectProps<T>,
  'children'
> {
  label?: string;
  description?: string;
  errorMessage?: string | ((validation: ValidationResult) => string);
  items?: Iterable<T>;
  children: React.ReactNode | ((item: T) => React.ReactNode);
  size?: ButtonProps['size'];
  enableSearch?: boolean;
  filterBehavior?: 'contains' | 'startsWith';
  variant?: ButtonProps['variant'];
  /** Lets a narrow trigger open a wider list, such as one with long section titles. */
  popoverClassName?: string;
  /** Lines the list up under this element, at its width, in place of the trigger. */
  popoverTriggerRef?: React.RefObject<Element | null>;
}

export function SelectRoot<T extends object>(props: AriaSelectProps<T>) {
  return (
    <AriaSelect<T>
      {...props}
      className={composeRenderProps(props.className, (className) =>
        cn('group relative flex flex-col gap-1', className),
      )}
    >
      {props.children}
    </AriaSelect>
  );
}

export function Select<T extends object>({
  children,
  className,
  description,
  errorMessage,
  items,
  label,
  popoverClassName,
  popoverTriggerRef,
  size = 'default',
  variant = 'outline',
  ...props
}: SelectProps<T>) {
  // react-aria sizes the list to the trigger button, so an outside anchor
  // passes its own width, read each time the list opens.
  const [anchorWidth, setAnchorWidth] = React.useState<number>();
  return (
    <SelectRoot
      {...props}
      onOpenChange={(isOpen) => {
        const anchor = popoverTriggerRef?.current;
        if (isOpen && anchor)
          setAnchorWidth(anchor.getBoundingClientRect().width);
        props.onOpenChange?.(isOpen);
      }}
    >
      {label && <FieldLabel>{label}</FieldLabel>}
      <Button
        size={size}
        variant={variant}
        data-slot="select-trigger"
        className={cn('text-start', className)}
      >
        <SelectValue
          data-slot="select-value"
          className="placeholder-shown:text-muted-foreground box-trim min-w-0 flex-1 overflow-x-clip text-ellipsis whitespace-nowrap"
        >
          {({ defaultChildren, selectedText }) =>
            selectedText || defaultChildren
          }
        </SelectValue>
        <IconChevronDown aria-hidden />
      </Button>
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{errorMessage}</FieldError>
      <Popover
        className={cn('w-(--trigger-width) min-w-32', popoverClassName)}
        placement="bottom start"
        triggerRef={popoverTriggerRef}
        style={
          anchorWidth === undefined
            ? undefined
            : ({ '--trigger-width': `${anchorWidth}px` } as React.CSSProperties)
        }
      >
        <ListBox
          items={items}
          className="max-h-[inherit] overflow-auto border-none p-1 outline-hidden [clip-path:inset(0_0_0_0_round_.75rem)]"
        >
          {children}
        </ListBox>
      </Popover>
    </SelectRoot>
  );
}

export function SelectItem(props: ListBoxItemProps) {
  return <DropdownItem {...props} />;
}

export function SelectSection<T extends object>(
  props: DropdownSectionProps<T>,
) {
  return <DropdownSection {...props} />;
}
