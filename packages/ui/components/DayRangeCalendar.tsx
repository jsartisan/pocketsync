'use client';

import {
  getLocalTimeZone,
  parseDate,
  today,
  type CalendarDate,
} from '@internationalized/date';

import { RangeCalendar } from './RangeCalendar';

/** A range of calendar days, both ends included, as `YYYY-MM-DD`. */
export interface DayRange {
  start: string;
  end: string;
}

export interface DayRangeCalendarProps {
  value: DayRange | null;
  /** Fires once both ends are picked. */
  onChange: (value: DayRange) => void;
  'aria-label': string;
  /** Days after today cannot be picked. */
  disableFuture?: boolean;
  className?: string;
}

/** "Nov 4", or "Nov 1 – 3" for a range, in the viewer's locale. */
export function dayRangeLabel({ end, start }: DayRange): string {
  const format = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  });
  const from = parseDate(start).toDate(getLocalTimeZone());
  const to = parseDate(end).toDate(getLocalTimeZone());
  return start === end ? format.format(from) : format.formatRange(from, to);
}

/** A `RangeCalendar` that speaks `YYYY-MM-DD` strings, so its caller needs
 *  no date library. */
export function DayRangeCalendar({
  className,
  disableFuture = false,
  onChange,
  value,
  ...props
}: DayRangeCalendarProps) {
  return (
    <RangeCalendar<CalendarDate>
      aria-label={props['aria-label']}
      className={className}
      value={
        value
          ? { start: parseDate(value.start), end: parseDate(value.end) }
          : null
      }
      maxValue={disableFuture ? today(getLocalTimeZone()) : undefined}
      onChange={(range) => {
        if (!range) return;
        onChange({ start: range.start.toString(), end: range.end.toString() });
      }}
    />
  );
}
