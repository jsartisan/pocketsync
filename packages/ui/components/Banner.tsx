'use client';

import * as React from 'react';
import { tv, type VariantProps } from 'tailwind-variants';

import { cn } from '../lib/utils';

type BannerVariant = NonNullable<
  VariantProps<typeof bannerHeaderVariants>['variant']
>;

const BannerContext = React.createContext<BannerVariant>('warning');

const bannerHeaderVariants = tv({
  base: 'flex items-center gap-2 px-5 py-3 text-sm font-semibold',
  variants: {
    variant: {
      warning: 'bg-warning text-warning-foreground',
      destructive: 'bg-destructive text-destructive-foreground',
      success: 'bg-success text-success-foreground',
      info: 'bg-blue-600 text-white',
    },
  },
  defaultVariants: {
    variant: 'warning',
  },
});

export interface BannerProps
  extends
    React.ComponentProps<'div'>,
    VariantProps<typeof bannerHeaderVariants> {}

export function Banner({
  children,
  className,
  variant = 'warning',
  ...props
}: BannerProps) {
  return (
    <BannerContext.Provider value={variant}>
      <div
        data-slot="banner"
        role="status"
        className={cn(
          'bg-card shadow-100 overflow-hidden rounded-xl',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </BannerContext.Provider>
  );
}

export function BannerHeader({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  const variant = React.useContext(BannerContext);
  return (
    <div
      data-slot="banner-header"
      className={bannerHeaderVariants({ variant, className })}
      {...props}
    />
  );
}

export function BannerTitle({
  className,
  ...props
}: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="banner-title"
      className={cn('font-semibold', className)}
      {...props}
    />
  );
}

export function BannerContent({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="banner-content"
      className={cn('flex flex-col gap-3 px-3 py-3', className)}
      {...props}
    />
  );
}

export function BannerDescription({
  className,
  ...props
}: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="banner-description"
      className={cn('text-foreground/80 text-sm leading-relaxed', className)}
      {...props}
    />
  );
}

export function BannerFooter({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="banner-footer"
      className={cn('flex flex-wrap items-center gap-2', className)}
      {...props}
    />
  );
}
