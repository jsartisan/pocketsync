'use client';

import * as React from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { TextArea as RACTextarea } from 'react-aria-components';

import { cn } from '../lib/utils';

export const textareaStyles = tv({
  base: 'placeholder:text-muted-foreground text-foreground resize-none aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive flex field-sizing-content min-h-16 w-full rounded-md px-3 py-2 text-base transition-[color,box-shadow] outline-none focus:ring-2 focus:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
  variants: {
    variant: {
      default: 'shadow-50 bg-background',
      subtle:
        'border-transparent bg-muted shadow-inset-50 focus:bg-background focus:shadow-none dark:focus:bg-input/30',
      /** No fill or ring, for a field inside a frame that shows focus itself. */
      ghost: 'bg-transparent px-1 py-1 focus:ring-0',
    },
  },
  defaultVariants: {
    variant: 'subtle',
  },
});

export type TextareaVariant = NonNullable<
  VariantProps<typeof textareaStyles>['variant']
>;

export interface TextareaProps extends React.ComponentProps<'textarea'> {
  variant?: TextareaVariant;
}

function Textarea({ className, variant, ...props }: TextareaProps) {
  return (
    <RACTextarea
      data-slot="textarea"
      className={cn(textareaStyles({ variant }), className)}
      {...props}
    />
  );
}

export { Textarea };
