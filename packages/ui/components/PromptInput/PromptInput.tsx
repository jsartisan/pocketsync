'use client';

import type { PromptInputFile } from './types';

import { nanoid } from 'nanoid';
import {
  createContext,
  useCallback,
  useContext,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ChangeEventHandler,
  type FormEvent,
  type FormEventHandler,
  type HTMLAttributes,
  type RefObject,
} from 'react';

import { cn } from '../../lib/utils';
import { withFileType } from '../../lib/withFileType';
import { useMountEffect } from '../../hooks/useMountEffect';
import { useDocumentEvent } from '../../hooks/useGlobalEvent';
import { InputGroup, type InputGroupProps } from '../InputGroup';

export type AttachmentsContext = {
  files: (PromptInputFile & { id: string })[];
  add: (files: File[] | FileList) => void;
  remove: (id: string) => void;
  clear: () => void;
  openFileDialog: () => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
};

const LocalAttachmentsContext = createContext<AttachmentsContext | null>(null);

export const usePromptInputAttachments = () => {
  const context = useContext(LocalAttachmentsContext);
  if (!context) {
    throw new Error(
      'usePromptInputAttachments must be used within a PromptInput',
    );
  }
  return context;
};

export type PromptInputMessage = {
  text?: string;
  files?: PromptInputFile[];
};

export type PromptInputProps = Omit<
  HTMLAttributes<HTMLFormElement>,
  'onSubmit' | 'onError'
> & {
  accept?: string;
  multiple?: boolean;
  globalDrop?: boolean;
  maxFiles?: number;
  maxFileSize?: number;
  onError?: (err: {
    /** `read`: an attachment could not be read back at submit. */
    code: 'max_files' | 'max_file_size' | 'accept' | 'read';
    message: string;
  }) => void;
  onSubmit: (
    message: PromptInputMessage,
    event: FormEvent<HTMLFormElement>,
  ) => void | Promise<void>;
  variant?: InputGroupProps['variant'];
};

/**
 * Whether a file matches an `accept` list as a file picker reads it: comma
 * separated MIME types, `type/*` wildcards and `.ext` suffixes. An empty
 * list accepts everything.
 */
function matchesAcceptList(accept: string | undefined, file: File): boolean {
  const tokens = (accept ?? '')
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

function preventFileDragOver(e: DragEvent) {
  if (e.dataTransfer?.types?.includes('Files')) {
    e.preventDefault();
  }
}

export const PromptInput = ({
  accept,
  children,
  className,
  globalDrop,
  maxFileSize,
  maxFiles,
  multiple,
  onError,
  onSubmit,
  variant,
  ...props
}: PromptInputProps) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [files, setFiles] = useState<(PromptInputFile & { id: string })[]>([]);

  const openFileDialog = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const matchesAccept = useCallback(
    (f: File) => matchesAcceptList(accept, f),
    [accept],
  );

  const add = useCallback(
    (fileList: File[] | FileList) => {
      const incoming = Array.from(fileList, withFileType);
      const accepted = incoming.filter((f) => matchesAccept(f));
      if (incoming.length && accepted.length === 0) {
        onError?.({
          code: 'accept',
          message: 'No files match the accepted types.',
        });
        return;
      }
      const withinSize = (f: File) =>
        maxFileSize ? f.size <= maxFileSize : true;
      const sized = accepted.filter(withinSize);
      if (accepted.length > 0 && sized.length === 0) {
        onError?.({
          code: 'max_file_size',
          message: 'All files exceed the maximum size.',
        });
        return;
      }

      setFiles((prev) => {
        const capacity =
          typeof maxFiles === 'number'
            ? Math.max(0, maxFiles - prev.length)
            : undefined;
        const capped =
          typeof capacity === 'number' ? sized.slice(0, capacity) : sized;
        if (typeof capacity === 'number' && sized.length > capacity) {
          onError?.({
            code: 'max_files',
            message: 'Too many files. Some were not added.',
          });
        }
        const next: (PromptInputFile & { id: string })[] = [];
        for (const file of capped) {
          next.push({
            id: nanoid(),
            type: 'file',
            url: URL.createObjectURL(file),
            mediaType: file.type,
            filename: file.name,
          });
        }
        return prev.concat(next);
      });
    },
    [matchesAccept, maxFiles, maxFileSize, onError],
  );

  const remove = useCallback((id: string) => {
    setFiles((prev) => {
      const found = prev.find((file) => file.id === id);
      if (found?.url) URL.revokeObjectURL(found.url);
      return prev.filter((file) => file.id !== id);
    });
  }, []);

  const clear = useCallback(() => {
    setFiles((prev) => {
      for (const file of prev) {
        if (file.url) URL.revokeObjectURL(file.url);
      }
      return [];
    });
  }, []);

  const addDropped = useEffectEvent((e: DragEvent) => {
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
    }
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      add(e.dataTransfer.files);
    }
  });

  // Drops anywhere on the composer. Listening on the form rather than the
  // textarea alone is what makes the whole box a target — and cancelling
  // `dragover` is what makes it one at all.
  const attachForm = useCallback((form: HTMLFormElement) => {
    const onDrop = (e: DragEvent) => addDropped(e);
    form.addEventListener('dragover', preventFileDragOver);
    form.addEventListener('drop', onDrop);
    return () => {
      form.removeEventListener('dragover', preventFileDragOver);
      form.removeEventListener('drop', onDrop);
    };
  }, []);

  useDocumentEvent('dragover', preventFileDragOver, { enabled: !!globalDrop });
  useDocumentEvent('drop', (e) => addDropped(e), { enabled: !!globalDrop });

  const revokeLocalUrls = useEffectEvent(() => {
    for (const file of files) {
      if (file.url) URL.revokeObjectURL(file.url);
    }
  });
  useMountEffect(() => () => revokeLocalUrls());

  const handleChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    if (event.currentTarget.files) {
      add(event.currentTarget.files);
    }
    // The picked files now live in state; emptying the input lets the same
    // file be picked again after it is removed.
    event.currentTarget.value = '';
  };

  const convertBlobUrlToDataUrl = async (url: string): Promise<string> => {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const ctx = useMemo<AttachmentsContext>(
    () => ({
      files,
      add,
      remove,
      clear,
      openFileDialog,
      fileInputRef: inputRef,
    }),
    [files, add, remove, clear, openFileDialog],
  );

  const handleSubmit: FormEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const text = (new FormData(form).get('message') as string) || '';

    const accepted = () => {
      clear();
      form.reset();
    };

    Promise.all(
      files.map(async ({ id: _id, ...item }) => {
        if (item.url && item.url.startsWith('blob:')) {
          return {
            ...item,
            url: await convertBlobUrlToDataUrl(item.url),
          };
        }
        return item;
      }),
    ).then(
      (convertedFiles: PromptInputFile[]) => {
        try {
          const result = onSubmit({ text, files: convertedFiles }, event);
          if (result instanceof Promise) {
            result.then(accepted, () => {});
          } else {
            accepted();
          }
        } catch {
          // Same, thrown synchronously.
        }
      },
      (error: unknown) => onError?.({ code: 'read', message: String(error) }),
    );
  };

  return (
    <LocalAttachmentsContext.Provider value={ctx}>
      <input
        accept={accept}
        aria-label="Upload files"
        className="hidden"
        multiple={multiple}
        onChange={handleChange}
        ref={inputRef}
        title="Upload files"
        type="file"
      />
      <form
        className={cn('w-full', className)}
        onSubmit={handleSubmit}
        ref={attachForm}
        {...props}
      >
        <InputGroup className="h-auto" variant={variant}>
          {children}
        </InputGroup>
      </form>
    </LocalAttachmentsContext.Provider>
  );
};

export type PromptInputBodyProps = HTMLAttributes<HTMLDivElement>;

export const PromptInputBody = ({
  className,
  ...props
}: PromptInputBodyProps) => (
  <div className={cn('contents', className)} {...props} />
);
