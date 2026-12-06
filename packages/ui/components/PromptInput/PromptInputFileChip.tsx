'use client';

import type { ReactNode } from 'react';

import { IconFileTypePdf, IconPaperclip, IconX } from '@tabler/icons-react';

import { Icon } from '../Icon';
import { cn } from '../../lib/utils';
import { Button } from '../Button';
import { Tooltip, TooltipTrigger } from '../Tooltip';

export type PromptInputFileChipProps = {
  filename?: string;
  mediaType?: string;
  onRemove: () => void;
  /** @default 'Remove attachment' */
  removeLabel?: string;
  /** Dims the chip beside an "Uploading" label. */
  isUploading?: boolean;
  /** Rendered inside the chip, under the remove button. */
  children?: ReactNode;
};

/** One file waiting in the composer, such as a PDF: its icon and name, removable. */
export function PromptInputFileChip({
  children,
  filename,
  isUploading,
  mediaType,
  onRemove,
  removeLabel = 'Remove attachment',
}: PromptInputFileChipProps) {
  const name = filename || 'Unknown file';
  return (
    <div className="group relative h-8 w-auto max-w-full rounded-md border">
      <div
        className={cn(
          'text-muted-foreground flex size-full max-w-full cursor-pointer items-center justify-start gap-2 overflow-hidden px-2',
          isUploading && 'opacity-60',
        )}
      >
        <Icon
          icon={
            mediaType === 'application/pdf' ? IconFileTypePdf : IconPaperclip
          }
          size="sm"
          className="shrink-0"
        />
        <div className="min-w-0 flex-1">
          <TooltipTrigger delay={400}>
            <h4 className="w-full truncate text-left text-sm font-medium">
              {name}
            </h4>
            <Tooltip>
              <div className="text-muted-foreground text-xs">
                <h4 className="max-w-[240px] overflow-hidden text-left text-sm font-semibold break-words whitespace-normal">
                  {name}
                </h4>
                {mediaType && <div>{mediaType}</div>}
              </div>
            </Tooltip>
          </TooltipTrigger>
        </div>
        {isUploading ? (
          <span className="shrink-0 text-xs">Uploading</span>
        ) : null}
      </div>
      {children}
      <Button
        aria-label={removeLabel}
        className="absolute -top-1.5 -right-1.5 size-6 rounded-full opacity-0 group-hover:opacity-100"
        onPress={onRemove}
        size="icon"
        variant="outline"
      >
        <Icon icon={IconX} size="xxs" />
      </Button>
    </div>
  );
}
