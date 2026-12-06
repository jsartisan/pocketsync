'use client';

import * as React from 'react';
import { IconX } from '@tabler/icons-react';
import { tv, type VariantProps } from 'tailwind-variants';

import { cn } from '../lib/utils';
import { Icon, type IconProps } from './Icon';
import { Button, type ButtonProps } from './Button';

type AlertVariant = NonNullable<
  VariantProps<typeof alertIconVariants>['variant']
>;
type AlertAppearance = NonNullable<
  VariantProps<typeof alertVariants>['appearance']
>;

const AlertContext = React.createContext<{
  variant: AlertVariant;
  appearance: AlertAppearance;
}>({ variant: 'info', appearance: 'card' });

/**
 * `card` is a raised row with the icon in a badge. `tinted` is washed in the
 * variant's colour with a bare icon — a compact status line inside a panel,
 * where a second raised card would read as a card within a card.
 */
const alertVariants = tv({
  base: 'flex items-center rounded-lg',
  variants: {
    appearance: {
      card: 'bg-card shadow-100 gap-3 p-2',
      tinted: 'gap-2 border px-2.5 py-1.5',
    },
    variant: {
      info: '',
      warning: '',
      success: '',
      destructive: '',
      neutral: '',
    },
  },
  compoundVariants: [
    {
      appearance: 'tinted',
      variant: 'info',
      class: 'border-blue-500/30 bg-blue-500/10',
    },
    {
      appearance: 'tinted',
      variant: 'warning',
      class: 'border-warning/40 bg-warning/10',
    },
    {
      appearance: 'tinted',
      variant: 'success',
      class: 'border-success/30 bg-success/10',
    },
    {
      appearance: 'tinted',
      variant: 'destructive',
      class: 'border-destructive/30 bg-destructive/10',
    },
    {
      appearance: 'tinted',
      variant: 'neutral',
      class: 'border-border bg-muted',
    },
  ],
  defaultVariants: {
    appearance: 'card',
    variant: 'info',
  },
});

export interface AlertProps
  extends React.ComponentProps<'div'>, VariantProps<typeof alertVariants> {
  /** When provided, renders a trailing dismiss button that calls this. */
  onDismiss?: () => void;
}

export function Alert({
  appearance = 'card',
  children,
  className,
  onDismiss,
  variant = 'info',
  ...props
}: AlertProps) {
  return (
    <AlertContext.Provider
      value={{ variant: variant ?? 'info', appearance: appearance ?? 'card' }}
    >
      <div
        data-slot="alert"
        role="status"
        className={alertVariants({ appearance, variant, className })}
        {...props}
      >
        {children}
        {onDismiss ? <AlertClose onPress={onDismiss} /> : null}
      </div>
    </AlertContext.Provider>
  );
}

const alertIconVariants = tv({
  base: 'flex shrink-0 items-center justify-center',
  variants: {
    appearance: {
      card: 'size-8 rounded-md',
      tinted: '',
    },
    variant: {
      info: '',
      warning: '',
      success: '',
      destructive: '',
      neutral: '',
    },
  },
  compoundVariants: [
    {
      appearance: 'card',
      variant: 'info',
      class: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400',
    },
    {
      appearance: 'card',
      variant: 'warning',
      class: 'bg-warning/20 text-warning-foreground dark:text-warning',
    },
    {
      appearance: 'card',
      variant: 'success',
      class: 'bg-success/15 text-success dark:bg-success/20',
    },
    {
      appearance: 'card',
      variant: 'destructive',
      class: 'bg-destructive text-destructive-foreground',
    },
    {
      appearance: 'card',
      variant: 'neutral',
      class: 'bg-muted text-muted-foreground',
    },
    {
      appearance: 'tinted',
      variant: 'info',
      class: 'text-blue-600 dark:text-blue-400',
    },
    {
      appearance: 'tinted',
      variant: 'warning',
      class: 'text-warning-foreground dark:text-warning',
    },
    { appearance: 'tinted', variant: 'success', class: 'text-success' },
    { appearance: 'tinted', variant: 'destructive', class: 'text-destructive' },
    {
      appearance: 'tinted',
      variant: 'neutral',
      class: 'text-muted-foreground',
    },
  ],
  defaultVariants: {
    appearance: 'card',
    variant: 'info',
  },
});

export interface AlertIconProps extends Omit<
  React.ComponentProps<'div'>,
  'children'
> {
  icon: IconProps['icon'];
}

export function AlertIcon({ className, icon, ...props }: AlertIconProps) {
  const { appearance, variant } = React.useContext(AlertContext);
  return (
    <div
      data-slot="alert-icon"
      className={alertIconVariants({ appearance, variant, className })}
      {...props}
    >
      <Icon icon={icon} size="sm" />
    </div>
  );
}

export function AlertDescription({
  className,
  ...props
}: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="alert-description"
      className={cn('text-foreground flex-1 text-sm', className)}
      {...props}
    />
  );
}

export function AlertLink({ className, ...props }: ButtonProps) {
  return (
    <Button
      data-slot="alert-link"
      variant="link"
      className={cn(
        'text-foreground h-auto p-0 font-medium underline underline-offset-2',
        className,
      )}
      {...props}
    />
  );
}

export function AlertActions({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-actions"
      className={cn('flex shrink-0 items-center gap-2', className)}
      {...props}
    />
  );
}

export function AlertClose({ className, ...props }: ButtonProps) {
  return (
    <Button
      data-slot="alert-close"
      variant="ghost"
      size="icon-sm"
      aria-label="Dismiss"
      className={cn('text-muted-foreground shrink-0', className)}
      {...props}
    >
      <IconX />
    </Button>
  );
}
