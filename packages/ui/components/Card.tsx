import * as React from 'react';
import { tv, type VariantProps } from 'tailwind-variants';

import { cn } from '../lib/utils';

const revealedSurface =
  'group relative before:absolute before:-top-1.5 before:-left-1.5 before:size-[calc(100%+(var(--spacing)*3))] before:opacity-0 before:transition-opacity before:duration-200 before:content-[""] hover:before:opacity-100 focus-visible:before:opacity-100 has-[a:focus-visible]:before:opacity-100 has-[[aria-expanded=true]]:before:opacity-100';

export const cardVariants = tv({
  base: 'text-card-foreground flex flex-col gap-5 rounded-xl squircle py-5',
  variants: {
    variant: {
      default: 'bg-card shadow-card',
      outline: 'bg-card shadow-50',
      dashed: 'bg-card border border-dashed border-border',
      subtle: 'bg-muted/30 shadow-50',
      secondary: 'bg-secondary/30 shadow-50',
      'ghost-link': [
        revealedSurface,
        'gap-3 py-0 no-underline outline-none before:bg-background before:shadow-100 before:rounded-xl before:squircle',
      ],
      'subtle-link': [
        revealedSurface,
        'cursor-pointer gap-0 py-0 before:bg-sidebar/50 before:rounded-2xl',
      ],
    },
    scrollable: {
      // scrollbar-gutter keeps the content width identical with and without a
      // scrollbar. Without it, content that crosses the scroll threshold
      // (a grid finishing its first paint, a list growing) reflows by the
      // scrollbar's width one beat later — visible as a flicker on
      // classic-scrollbar setups.
      true: 'h-full grow overflow-y-auto p-3 [scrollbar-gutter:stable]',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

function Card({
  className,
  scrollable,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof cardVariants>) {
  return (
    <div
      data-slot="card"
      className={cardVariants({ variant, scrollable, className })}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        'group/card-header squircle @container/card-header grid auto-rows-min items-start gap-1 rounded-t-xl px-5 group-data-[size=sm]/card:px-3 has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-4 group-data-[size=sm]/card:[.border-b]:pb-3',
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-title"
      className={cn('leading-none font-semibold', className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
        className,
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-content"
      className={cn('px-5', className)}
      {...props}
    />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('flex items-center px-5 [.border-t]:pt-6', className)}
      {...props}
    />
  );
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
};
