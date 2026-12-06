'use client';

import { tv, type VariantProps } from 'tailwind-variants';
import {
  composeRenderProps,
  InputProps as RACInputProps,
  Input as RACInput,
} from 'react-aria-components';

export const inputStyles = tv({
  base: [
    'file:text-foreground text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground w-full min-w-0 rounded-md outline-none file:inline-flex file:h-7 file:border-0 file:bg-background file:text-sm file:font-medium [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none',
  ],
  variants: {
    variant: {
      default: 'border bg-background dark:bg-input/30',
      subtle:
        'border-transparent bg-muted shadow-inset-50 focus:bg-background dark:focus:bg-input/30 focus:shadow-none',
    },
    size: {
      sm: 'h-7 pointer-coarse:h-9 px-2.5 py-1 text-sm',
      default: 'h-8 pointer-coarse:h-10 px-3 py-1 text-base md:text-sm',
      lg: 'h-9 px-3.5 py-1.5 text-base',
    },
    isDisabled: {
      true: 'pointer-events-none cursor-not-allowed opacity-50',
    },
    isFocusVisible: {
      true: 'ring-ring/50 border-transparent ring-2',
    },
    isFocused: {
      true: 'ring-ring/50 z-10 border-transparent ring-2',
    },
    isInvalid: {
      true: 'ring-destructive/20 dark:ring-destructive/40 border-destructive',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'default',
  },
});

export type InputSize = NonNullable<VariantProps<typeof inputStyles>['size']>;

export type InputVariant = NonNullable<
  VariantProps<typeof inputStyles>['variant']
>;

export interface InputProps extends RACInputProps {
  inputSize?: InputSize;
  variant?: InputVariant;
}

function Input({ className, inputSize, type, variant, ...props }: InputProps) {
  return (
    <RACInput
      type={type}
      data-slot="input"
      className={composeRenderProps(className, (className, renderProps) =>
        inputStyles({ ...renderProps, size: inputSize, variant, className }),
      )}
      {...props}
    />
  );
}

export { Input };
