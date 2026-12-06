'use client';

import React from 'react';
import { VariantProps } from 'tailwind-variants';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import {
  NumberField as AriaNumberField,
  NumberFieldProps as AriaNumberFieldProps,
  Button,
  ButtonProps,
  ValidationResult,
} from 'react-aria-components';

import { Icon } from './Icon';
import { cn } from '../lib/utils';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  type InputGroupProps,
} from './InputGroup';
import {
  FieldDescription,
  FieldError,
  FieldLabel,
  fieldVariants,
} from './Field';

export interface NumberFieldProps
  extends AriaNumberFieldProps, VariantProps<typeof fieldVariants> {
  label?: string;
  description?: string;
  errorMessage?: string | ((validation: ValidationResult) => string);
  /**
   * `inline` is the design-tool field: the label sits inside the input as a
   * short prefix ("W", "X", "°"), there are no stepper arrows, the fill is
   * flat (no inset), and dragging the prefix sideways scrubs the value —
   * Shift for ten steps at a time. One row per number, which is what a dense
   * property panel needs.
   */
  variant?: 'default' | 'inline';
  /** Inline only: an icon or glyph shown in place of the text label, for
   *  properties without a one-letter name (rotation, opacity, radius). The
   *  label still names the field for assistive tech. */
  prefix?: React.ReactNode;
  /** Default variant only: the input's height, as on `InputGroup`. */
  size?: InputGroupProps['size'];
}

export function NumberField({
  description,
  errorMessage,
  label,
  orientation = 'vertical',
  prefix,
  size,
  variant = 'default',
  ...props
}: NumberFieldProps) {
  if (variant === 'inline') {
    return <InlineNumberField label={label} prefix={prefix} {...props} />;
  }

  const isHorizontal = orientation === 'horizontal';

  return (
    <AriaNumberField {...props} className={fieldVariants({ orientation })}>
      <FieldLabel className={cn(isHorizontal && 'whitespace-nowrap')}>
        {label}
      </FieldLabel>
      <InputGroup size={size} className={cn(isHorizontal && 'w-20 shrink-0')}>
        <InputGroupInput />
        <div className="grid h-full w-6 shrink-0 grid-rows-[1fr_1px_1fr] rounded-r-[inherit] border-s">
          <StepperButton slot="increment" className="rounded-tr-[inherit]">
            <Icon icon={IconChevronUp} aria-hidden size="xxs" />
          </StepperButton>
          <div className="border-b" />
          <StepperButton slot="decrement" className="rounded-br-[inherit]">
            <Icon icon={IconChevronDown} aria-hidden size="xxs" />
          </StepperButton>
        </div>
      </InputGroup>

      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{errorMessage}</FieldError>
    </AriaNumberField>
  );
}

function InlineNumberField({
  label,
  prefix,
  ...props
}: Omit<AriaNumberFieldProps, 'className'> & {
  label?: string;
  prefix?: React.ReactNode;
}) {
  const scrubRef = React.useRef<{ x: number; value: number } | null>(null);
  const { maxValue, minValue, onChange, step = 1, value } = props;
  const canScrub = typeof value === 'number' && !!onChange && !props.isDisabled;

  const clamp = (n: number) =>
    Math.min(maxValue ?? Infinity, Math.max(minValue ?? -Infinity, n));

  return (
    <AriaNumberField
      aria-label={label}
      {...props}
      className="group/field min-w-0 flex-1"
    >
      <InputGroup size="sm" variant="outline">
        {(prefix ?? label) && (
          <InputGroupAddon
            aria-hidden
            className={cn(
              'min-w-6 justify-start pr-0 text-xs',
              canScrub && 'cursor-ew-resize touch-none',
            )}
            onPointerDown={(event) => {
              if (!canScrub || event.button !== 0) return;
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              scrubRef.current = { x: event.clientX, value: value as number };
            }}
            onPointerMove={(event) => {
              const scrub = scrubRef.current;
              if (!scrub) return;
              const steps = Math.round((event.clientX - scrub.x) / 2);
              const next = clamp(
                scrub.value + steps * step * (event.shiftKey ? 10 : 1),
              );
              if (next !== value) onChange?.(next);
            }}
            onPointerUp={(event) => {
              scrubRef.current = null;
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
              }
            }}
          >
            {prefix ?? label}
          </InputGroupAddon>
        )}
        <InputGroupInput className="px-1.5 text-xs tabular-nums" />
      </InputGroup>
    </AriaNumberField>
  );
}

function StepperButton(props: ButtonProps) {
  return (
    <Button
      {...props}
      className={cn(
        'text-muted-foreground hover:text-foreground hover:bg-muted pressed:bg-accent flex min-h-0 cursor-default items-center justify-center border-0 p-0 transition-colors group-disabled:opacity-40 forced-colors:group-disabled:text-[GrayText]',
        props.className,
      )}
    />
  );
}
