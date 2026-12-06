'use client';

import type { ComponentProps } from 'react';

import { cn } from '../lib/utils';

interface NativeColorInputProps extends Omit<
  ComponentProps<'input'>,
  'type' | 'value' | 'onChange'
> {
  value: string;
  onChange: (color: string) => void;
}

export function NativeColorInput({
  className,
  onChange,
  ...props
}: NativeColorInputProps) {
  return (
    <input
      {...props}
      type="color"
      onChange={(e) => onChange(e.target.value)}
      className={cn('cursor-pointer', className)}
    />
  );
}
