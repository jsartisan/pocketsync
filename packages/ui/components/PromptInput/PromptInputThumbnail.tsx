'use client';

import type { ReactNode } from 'react';

import {
  MediaTile,
  MediaTileImage,
  MediaTileRemove,
  MediaTileStatus,
} from '../MediaTile';

export type PromptInputThumbnailProps = {
  src: string;
  alt?: string;
  onRemove: () => void;
  /** @default 'Remove' */
  removeLabel?: string;
  /** Dims the picture under an "Uploading" label. */
  isUploading?: boolean;
  /** Rendered inside the tile, under the remove button. */
  children?: ReactNode;
};

/** One picture waiting in the composer: an upload, a library pick, a reference. */
export function PromptInputThumbnail({
  alt,
  children,
  isUploading,
  onRemove,
  removeLabel,
  src,
}: PromptInputThumbnailProps) {
  return (
    <MediaTile size="sm" className="size-14 shrink-0 rounded-md">
      <MediaTileImage
        src={src}
        alt={alt}
        dimmed={isUploading}
        className="size-full object-cover"
      />
      {isUploading ? <MediaTileStatus label="Uploading" /> : null}
      {children}
      <MediaTileRemove label={removeLabel} onPress={onRemove} />
    </MediaTile>
  );
}
