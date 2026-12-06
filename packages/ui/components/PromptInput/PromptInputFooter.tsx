'use client';

import type { PromptInputStatus } from './types';

import {
  IconArrowUp,
  IconLoader2,
  IconSquare,
  IconX,
} from '@tabler/icons-react';
import type { ComponentProps, HTMLAttributes } from 'react';

import { Icon } from '../Icon';
import { cn } from '../../lib/utils';
import { Button, type ButtonProps } from '../Button';
import { InputGroupAddon } from '../InputGroup';
import { usePromptInputAttachments } from './PromptInput';

export type PromptInputFooterProps = ComponentProps<typeof InputGroupAddon>;

/**
 * Tools and submit. `block-end` (the default) puts them on their own row under
 * the textarea; `inline-end` tucks them to the right of it, which keeps a
 * one-line composer to a single row and lets it grow upward from there.
 */
export const PromptInputFooter = ({
  align = 'block-end',
  className,
  ...props
}: PromptInputFooterProps) => {
  const attachments = usePromptInputAttachments();
  const effectiveAlign =
    align === 'inline-end' && attachments.files.length > 0
      ? 'block-end'
      : align;

  return (
    <InputGroupAddon
      align={effectiveAlign}
      className={cn(
        'gap-1',
        effectiveAlign === 'inline-end'
          ? 'items-end self-end pr-1.5 pb-1.5 has-[>button]:mr-0'
          : 'justify-between px-2',
        className,
      )}
      {...props}
    />
  );
};

export type PromptInputToolsProps = HTMLAttributes<HTMLDivElement>;

export const PromptInputTools = ({
  className,
  ...props
}: PromptInputToolsProps) => (
  <div className={cn('flex items-center gap-1', className)} {...props} />
);

export type PromptInputSubmitProps = ButtonProps & {
  status?: PromptInputStatus;
};

/** The send button. `status` swaps its icon while a reply is on the way. */
export const PromptInputSubmit = ({
  children,
  size = 'icon-sm',
  status,
  variant = 'default',
  ...props
}: PromptInputSubmitProps) => {
  const IconComponent = (() => {
    if (status === 'submitted') return IconLoader2;
    if (status === 'streaming') return IconSquare;
    if (status === 'error') return IconX;

    return IconArrowUp;
  })();

  return (
    <Button
      aria-label="Submit"
      size={size}
      type="submit"
      variant={variant}
      {...props}
    >
      {children ?? (
        <Icon
          icon={IconComponent}
          size="sm"
          className={status === 'submitted' ? 'animate-spin' : undefined}
        />
      )}
    </Button>
  );
};
