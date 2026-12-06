'use client';

import type { PromptInputFile } from './types';

import { IconPaperclip } from '@tabler/icons-react';
import {
  Children,
  Fragment,
  useCallback,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from 'react';

import { Icon } from '../Icon';
import { cn } from '../../lib/utils';
import { Button, type ButtonProps } from '../Button';
import { InputGroupAddon } from '../InputGroup';
import { usePromptInputAttachments } from './PromptInput';
import { PromptInputThumbnail } from './PromptInputThumbnail';
import { PromptInputFileChip } from './PromptInputFileChip';

export type PromptInputAttachmentProps = {
  data: PromptInputFile & { id: string };
  /** Dims the attachment under an "Uploading" label. */
  isUploading?: boolean;
  /** Rendered inside the attachment, under the remove button. */
  children?: ReactNode;
};

export function PromptInputAttachment({
  children,
  data,
  isUploading,
}: PromptInputAttachmentProps) {
  const attachments = usePromptInputAttachments();
  const remove = () => attachments.remove(data.id);

  if (isImage(data)) {
    return (
      <PromptInputThumbnail
        src={data.url}
        alt={data.filename || 'attachment'}
        isUploading={isUploading}
        removeLabel="Remove attachment"
        onRemove={remove}
      >
        {children}
      </PromptInputThumbnail>
    );
  }

  return (
    <PromptInputFileChip
      filename={data.filename}
      mediaType={data.mediaType}
      isUploading={isUploading}
      onRemove={remove}
    >
      {children}
    </PromptInputFileChip>
  );
}

function isImage(file: PromptInputFile): boolean {
  return !!file.mediaType?.startsWith('image/') && !!file.url;
}

export type PromptInputAttachmentsProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  'children'
> & {
  /** Pictures shown ahead of the attached images, such as library picks. */
  leading?: ReactNode;
  /** Files shown ahead of the attached files, such as PDFs picked again. */
  leadingFiles?: ReactNode;
  /** @default one `PromptInputAttachment` per file */
  children?: (attachment: PromptInputFile & { id: string }) => ReactNode;
};

/** The row of pictures and files above the textarea. Renders nothing while it is empty. */
export function PromptInputAttachments({
  children = (attachment) => <PromptInputAttachment data={attachment} />,
  className,
  leading,
  leadingFiles,
  ...props
}: PromptInputAttachmentsProps) {
  const attachments = usePromptInputAttachments();
  const [height, setHeight] = useState(0);
  const measureContent = useCallback((el: HTMLDivElement) => {
    const ro = new ResizeObserver(() => {
      setHeight(el.getBoundingClientRect().height);
    });
    ro.observe(el);
    setHeight(el.getBoundingClientRect().height);
    return () => ro.disconnect();
  }, []);

  const files = attachments.files.filter((f) => !isImage(f));
  const images = attachments.files.filter(isImage);
  const hasImages = images.length > 0 || Children.count(leading) > 0;
  const hasFiles = files.length > 0 || Children.count(leadingFiles) > 0;

  if (!hasFiles && !hasImages) {
    return null;
  }

  return (
    <InputGroupAddon
      align="block-start"
      aria-live="polite"
      className={cn(
        'overflow-hidden transition-[height] duration-200 ease-out',
        className,
      )}
      style={{ height }}
      {...props}
    >
      <div className="flex flex-col gap-2 py-1" ref={measureContent}>
        {hasFiles ? (
          <div className="flex flex-wrap gap-2">
            {leadingFiles}
            {files.map((file) => (
              <Fragment key={file.id}>{children(file)}</Fragment>
            ))}
          </div>
        ) : null}
        {hasImages ? (
          <div className="flex flex-wrap gap-2">
            {leading}
            {images.map((file) => (
              <Fragment key={file.id}>{children(file)}</Fragment>
            ))}
          </div>
        ) : null}
      </div>
    </InputGroupAddon>
  );
}

export type PromptInputAttachButtonProps = Omit<ButtonProps, 'onPress'>;

export const PromptInputAttachButton = ({
  'aria-label': ariaLabel = 'Attach images',
  ...props
}: PromptInputAttachButtonProps) => {
  const attachments = usePromptInputAttachments();

  return (
    <Button
      aria-label={ariaLabel}
      variant="ghost"
      size="icon-sm"
      {...props}
      onPress={() => attachments.openFileDialog()}
    >
      <Icon icon={IconPaperclip} size="sm" />
    </Button>
  );
};
