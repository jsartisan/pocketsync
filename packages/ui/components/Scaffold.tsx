import { forwardRef, HTMLAttributes } from 'react';

import { cn } from '../lib/utils';

const PADDING_CLASSES = 'px-4 @lg:px-6 @xl:px-12 @2xl:px-20 @3xl:px-24';

export const ScaffoldContainer = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement> & {
    bottomPadding?: boolean;
    size?: 'small' | 'default' | 'large' | 'full';
  }
>(({ bottomPadding, className, size = 'default', ...props }, ref) => {
  const maxWidthClass = {
    small: 'max-w-[768px]',
    default: 'max-w-[1200px]',
    large: 'max-w-[1600px]',
    full: 'max-w-none',
  }[size];

  return (
    <div
      ref={ref}
      {...props}
      className={cn(
        'mx-auto w-full',
        maxWidthClass,
        size === 'full' ? 'px-4' : PADDING_CLASSES,
        bottomPadding && 'pb-3',
        className,
      )}
      data-size={size}
    />
  );
});

export const ScaffoldTitle = forwardRef<
  HTMLHeadingElement,
  HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => {
  return (
    <h1
      ref={ref}
      {...props}
      className={cn('text-[15px] font-semibold', className)}
    />
  );
});

export const ScaffoldDescription = forwardRef<
  HTMLHeadingElement,
  HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => {
  return (
    <p
      ref={ref}
      {...props}
      className={cn('text-muted-foreground text-sm', className)}
    />
  );
});

export const ScaffoldSection = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement> & { isFullWidth?: boolean }
>(({ className, isFullWidth, ...props }, ref) => {
  return (
    <div
      ref={ref}
      {...props}
      className={cn(
        'flex flex-col',
        isFullWidth ? 'w-full' : 'gap-3 md:grid-cols-12 lg:grid',
        className,
      )}
    />
  );
});

ScaffoldTitle.displayName = 'ScaffoldTitle';
ScaffoldDescription.displayName = 'ScaffoldDescription';
ScaffoldContainer.displayName = 'ScaffoldContainer';
ScaffoldSection.displayName = 'ScaffoldSection';
