'use client';

import React from 'react';
import {
  ProgressBar as AriaProgressBar,
  ProgressBarProps as AriaProgressBarProps,
  composeRenderProps,
} from 'react-aria-components';

import { cn } from '../lib/utils';
import { FieldLabel } from './Field';

export interface ProgressBarProps extends AriaProgressBarProps {
  label?: string;
  /** `stacked`: label and value above the bar. `inline`: the value sits at the bar's end, on its row. */
  layout?: 'stacked' | 'inline';
}

export function ProgressBar({
  label,
  layout = 'stacked',
  ...props
}: ProgressBarProps) {
  const inline = layout === 'inline';
  return (
    <AriaProgressBar
      {...props}
      className={composeRenderProps(props.className, (className) =>
        cn(
          inline ? 'flex items-center gap-2' : 'flex flex-col gap-1',
          className,
        ),
      )}
    >
      {({ isIndeterminate, percentage, valueText }) => (
        <>
          {inline ? null : (
            <div className="flex justify-between gap-2">
              <FieldLabel>{label}</FieldLabel>
              <span className="text-muted-foreground text-sm">{valueText}</span>
            </div>
          )}
          <div
            className={cn(
              'bg-secondary/50 relative h-2 overflow-hidden rounded-full outline outline-1 -outline-offset-1 outline-transparent',
              inline ? 'min-w-0 flex-1' : 'w-64',
            )}
          >
            <div
              className={`bg-primary absolute top-0 h-full rounded-full forced-colors:bg-[Highlight] ${isIndeterminate ? 'animate-in slide-in-from-left-[20rem] repeat-infinite left-full duration-1000 ease-out' : 'left-0'}`}
              style={{ width: (isIndeterminate ? 40 : percentage) + '%' }}
            />
          </div>
          {inline ? (
            <span className="text-muted-foreground w-9 shrink-0 text-right text-xs tabular-nums">
              {valueText}
            </span>
          ) : null}
        </>
      )}
    </AriaProgressBar>
  );
}
