import type { Ref } from 'react';

import { withFileType } from '../lib/withFileType';

interface HiddenFileInputProps {
  ref?: Ref<HTMLInputElement>;
  /** Comma-separated MIME types or extensions, as the `accept` attribute. */
  accept?: string;
  multiple?: boolean;
  /** Pick a whole folder instead of individual files. */
  directory?: boolean;
  /** Receives the picked files. Not called when nothing was picked. */
  onSelect: (files: File[]) => void;
}

// React's input types leave these out, but React renders them as written.
const DIRECTORY_ATTRIBUTES: Record<string, string> = {
  webkitdirectory: '',
  directory: '',
};

export function HiddenFileInput({
  ref,
  accept,
  multiple,
  directory,
  onSelect,
}: HiddenFileInputProps) {
  return (
    <input
      ref={ref}
      {...(directory ? DIRECTORY_ATTRIBUTES : undefined)}
      type="file"
      hidden
      accept={accept}
      multiple={multiple}
      onChange={(event) => {
        const files = [...(event.target.files ?? [])].map(withFileType);
        // Cleared so picking the same file again still fires a change.
        event.target.value = '';
        if (files.length > 0) onSelect(files);
      }}
    />
  );
}
