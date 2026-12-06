'use client';

import React from 'react';
import { tv } from 'tailwind-variants';
import {
  composeRenderProps,
  ModalOverlay,
  ModalOverlayProps,
  Modal as RACModal,
} from 'react-aria-components';

import { cn } from '../lib/utils';

// Overlays share z-50 with Sheet and Lightbox, so the one opened last stays on
// top. Page-level layers such as FloatingActionDock stay below it.
const overlayStyles = tv({
  base: 'absolute top-0 left-0 isolate z-50 h-(--page-height) w-full bg-black/[50%] backdrop-blur-sm',
  variants: {
    isEntering: {
      true: 'animate-in fade-in duration-200 ease-out',
    },
    isExiting: {
      true: 'animate-out fade-out duration-200 ease-in',
    },
  },
});

// Below the md breakpoint a modal is a bottom drawer: full width, pinned to the
// bottom edge, sliding up. The ! sizes win over the desktop widths callers pass.
const modalStyles = tv({
  base: [
    'bg-background max-h-[inherit] overflow-auto rounded-lg squircle border shadow-lg outline outline-0 sm:rounded-lg',
    'max-md:w-full! max-md:max-w-full! max-md:max-h-[92dvh]! max-md:rounded-b-none max-md:border-x-0 max-md:border-b-0 max-md:pb-[env(safe-area-inset-bottom)]',
  ],
  variants: {
    isEntering: {
      true: 'animate-in fade-in-0 zoom-in-95 duration-200 max-md:fade-in-100 max-md:zoom-in-100 max-md:slide-in-from-bottom max-md:duration-300 max-md:ease-out',
    },
    isExiting: {
      true: 'animate-out fade-out-0 zoom-out-95 duration-200 max-md:fade-out-100 max-md:zoom-out-100 max-md:slide-out-to-bottom max-md:ease-in',
    },
  },
});

interface ModalProps extends Omit<ModalOverlayProps, 'className'> {
  className?: React.ComponentProps<typeof RACModal>['className'];
  overlayClassName?: ModalOverlayProps['className'];
}

export function Modal(props: ModalProps) {
  const {
    className,
    isDismissable = true,
    overlayClassName,
    ...overlayProps
  } = props;

  return (
    <ModalOverlay
      {...overlayProps}
      className={composeRenderProps(
        overlayClassName,
        (className, renderProps) => cn(overlayStyles(renderProps), className),
      )}
      isDismissable={isDismissable}
    >
      <div className="sticky top-0 left-0 box-border flex h-(--visual-viewport-height) w-full items-end justify-center md:items-center md:p-4">
        <RACModal
          className={composeRenderProps(className, (className, renderProps) =>
            cn(modalStyles(renderProps), className),
          )}
        >
          {overlayProps.children}
        </RACModal>
      </div>
    </ModalOverlay>
  );
}
