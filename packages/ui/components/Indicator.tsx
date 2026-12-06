'use client';

import * as React from 'react';
import { tv, type VariantProps } from 'tailwind-variants';

import { cn } from '../lib/utils';

/**
 * A coloured dot pinned to a corner (or edge) of its child — Mantine's
 * `Indicator`, minus the label. Use it to mark identity or status on something
 * that already has its own shape: an avatar, a row label, a menu item.
 */
export const indicatorDotVariants = tv({
  base: 'pointer-events-none absolute z-10 rounded-full',
  variants: {
    color: {
      amber: 'bg-amber-500',
      blue: 'bg-blue-500',
      cyan: 'bg-cyan-500',
      emerald: 'bg-emerald-500',
      rose: 'bg-rose-500',
      violet: 'bg-violet-500',
      primary: 'bg-primary',
      destructive: 'bg-destructive',
      success: 'bg-success',
      muted: 'bg-muted-foreground',
    },
    size: {
      xs: 'size-1.5',
      sm: 'size-2',
      default: 'size-2.5',
      lg: 'size-3',
    },
    position: {
      'top-start': 'top-0 left-0 -translate-x-1/2 -translate-y-1/2',
      'top-center': 'top-0 left-1/2 -translate-x-1/2 -translate-y-1/2',
      'top-end': 'top-0 right-0 translate-x-1/2 -translate-y-1/2',
      'middle-start': 'top-1/2 left-0 -translate-x-1/2 -translate-y-1/2',
      'middle-center': 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
      'middle-end': 'top-1/2 right-0 translate-x-1/2 -translate-y-1/2',
      'bottom-start': 'bottom-0 left-0 -translate-x-1/2 translate-y-1/2',
      'bottom-center': 'bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2',
      'bottom-end': 'bottom-0 right-0 translate-x-1/2 translate-y-1/2',
    },
    withBorder: {
      true: 'ring-background ring-2',
    },
  },
  defaultVariants: {
    color: 'primary',
    size: 'default',
    position: 'top-end',
  },
});

type IndicatorDotVariants = VariantProps<typeof indicatorDotVariants>;

export interface IndicatorProps
  // `color` on a div is the legacy HTML attribute — ours is the dot palette.
  extends Omit<React.ComponentProps<'div'>, 'color'>, IndicatorDotVariants {
  /** Hides the dot while keeping the child laid out identically. */
  disabled?: boolean;
  /** Adds a pulsing ring — for "live"/"working" rather than identity. */
  processing?: boolean;
  /** Wrap as `inline-block` instead of `block`, to sit inside a line of text. */
  inline?: boolean;
  /** Class for the dot itself. `className` styles the wrapper. */
  dotClassName?: string;
}

export function Indicator({
  children,
  className,
  color,
  disabled = false,
  dotClassName,
  inline = false,
  position,
  processing = false,
  size,
  withBorder,
  ...props
}: IndicatorProps) {
  return (
    <div
      data-slot="indicator"
      className={cn('relative', inline ? 'inline-block' : 'block', className)}
      {...props}
    >
      {disabled ? null : (
        <>
          {processing && (
            <span
              aria-hidden
              className={cn(
                indicatorDotVariants({ color, size, position }),
                'animate-ping opacity-75',
              )}
            />
          )}
          <span
            aria-hidden
            data-slot="indicator-dot"
            className={indicatorDotVariants({
              color,
              size,
              position,
              withBorder,
              className: dotClassName,
            })}
          />
        </>
      )}
      {children}
    </div>
  );
}
