import * as React from 'react';
import { tv, type VariantProps } from 'tailwind-variants';

import { cn } from '../lib/utils';

const kbdVariants = tv({
  base: [
    'bg-muted text-muted-foreground pointer-events-none inline-flex w-fit items-center justify-center gap-1 rounded-sm border px-1 font-sans font-medium select-none',
    "[&_svg:not([class*='size-'])]:size-3",
    '[[data-slot=tooltip-content]_&]:bg-background/20 [[data-slot=tooltip-content]_&]:text-background [[data-slot=tooltip-content]_&]:border-background/20',
  ],
  variants: {
    size: {
      default: 'h-5 min-w-5 text-[10px]',
      sm: 'h-4 min-w-4 text-[9px] rounded-[4px]',
    },
  },
  defaultVariants: {
    size: 'default',
  },
});

/**
 * Keyboard-shortcut hint. Renders inside tooltips with inverted colors
 * (keyed off the Tooltip's `data-slot="tooltip-content"`).
 */
function Kbd({
  className,
  size,
  ...props
}: React.ComponentProps<'kbd'> & VariantProps<typeof kbdVariants>) {
  return (
    <kbd
      data-slot="kbd"
      className={kbdVariants({ size, className })}
      {...props}
    />
  );
}

function KbdGroup({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn('inline-flex items-center gap-1', className)}
      {...props}
    />
  );
}

export { Kbd, KbdGroup };
