'use client';

import type { DateValue } from '@internationalized/date';

import {
  RangeCalendar as AriaRangeCalendar,
  type RangeCalendarProps as AriaRangeCalendarProps,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  Heading,
  composeRenderProps,
} from 'react-aria-components';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';

import { cn } from '../lib/utils';
import { Icon } from './Icon';
import { Button } from './Button';

export type RangeCalendarProps<T extends DateValue> = Omit<
  AriaRangeCalendarProps<T>,
  'children'
>;

/** A month calendar on which a range of days is picked: a first click
 *  starts it, a second ends it. */
export function RangeCalendar<T extends DateValue>({
  className,
  ...props
}: RangeCalendarProps<T>) {
  return (
    <AriaRangeCalendar
      {...props}
      className={composeRenderProps(className, (cls) =>
        cn('flex w-fit flex-col gap-3', cls),
      )}
    >
      <header className="flex items-center gap-2">
        <Button slot="previous" variant="ghost" size="icon-sm">
          <Icon icon={IconChevronLeft} size="sm" />
        </Button>
        <Heading className="flex-1 text-center text-sm font-semibold" />
        <Button slot="next" variant="ghost" size="icon-sm">
          <Icon icon={IconChevronRight} size="sm" />
        </Button>
      </header>
      <CalendarGrid className="border-separate border-spacing-y-0.5">
        <CalendarGridHeader>
          {(day) => (
            <CalendarHeaderCell className="text-muted-foreground size-8 text-xs font-medium">
              {day}
            </CalendarHeaderCell>
          )}
        </CalendarGridHeader>
        <CalendarGridBody>
          {(date) => (
            <CalendarCell
              date={date}
              className={({
                isDisabled,
                isFocusVisible,
                isOutsideMonth,
                isSelected,
                isSelectionEnd,
                isSelectionStart,
              }) =>
                cn(
                  'flex size-8 cursor-default items-center justify-center text-sm outline-none',
                  isOutsideMonth && 'invisible',
                  isDisabled && 'text-muted-foreground/40',
                  isSelected && 'bg-accent text-accent-foreground',
                  (isSelectionStart || isSelectionEnd) &&
                    'bg-primary text-primary-foreground',
                  isSelectionStart && 'rounded-l-md',
                  isSelectionEnd && 'rounded-r-md',
                  !isSelected && !isDisabled && 'hover:bg-muted rounded-md',
                  isFocusVisible && 'ring-ring ring-2',
                )
              }
            />
          )}
        </CalendarGridBody>
      </CalendarGrid>
    </AriaRangeCalendar>
  );
}
