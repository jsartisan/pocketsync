'use client';

import Text from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import { useCallback, useRef } from 'react';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor } from '@tiptap/react';
import Mention from '@tiptap/extension-mention';
import { splitBlock } from '@tiptap/pm/commands';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

import type { MentionTextareaProps } from './types';

import { cn } from '../../lib/utils';
import { textareaStyles } from '../Textarea';
import { MENTION_CHIP_CLASS } from './mention-chip';
import {
  createSuggestionConfig,
  suggestionPluginKey,
} from './suggestion-config';
import { parseFromString, serializeToString } from './mention-serializer';

function pastedFiles(event: ClipboardEvent): File[] {
  const files: File[] = [];
  for (const item of event.clipboardData?.items ?? []) {
    const file = item.kind === 'file' ? item.getAsFile() : null;
    if (file) files.push(file);
  }
  return files;
}

export function MentionTextarea({
  allowSpaces,
  autoFocus,
  className,
  disabled,
  editorClassName,
  listPlacement,
  mentions,
  onChange,
  onPasteFiles,
  onSubmit,
  placeholder,
  trigger = '@',
  value,
  variant,
}: MentionTextareaProps) {
  const isFocused = useRef(false);
  const mentionsRef = useRef(mentions);
  mentionsRef.current = mentions;
  // The editor is built once, so handlers read the latest through refs.
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;
  const onPasteFilesRef = useRef(onPasteFiles);
  onPasteFilesRef.current = onPasteFiles;
  const placeholderRef = useRef(placeholder);
  placeholderRef.current = placeholder;

  const handleUpdate = useCallback(
    ({
      editor,
    }: {
      editor: { getJSON: () => ReturnType<typeof JSON.parse> };
    }) => {
      const serialized = serializeToString(editor.getJSON());
      onChange(serialized);
    },
    [onChange],
  );

  const chipText = ({ node }: { node: ProseMirrorNode }) =>
    `${trigger}${node.attrs.label ?? node.attrs.id}`;

  const editor = useEditor({
    extensions: [
      Document,
      Paragraph,
      Text,
      UndoRedo,
      // useEditor re-applies editorProps on each render, which redraws the
      // decorations, so a getter is enough to keep the text current.
      Placeholder.configure({
        placeholder: () => placeholderRef.current ?? '',
      }),
      Mention.configure({
        HTMLAttributes: {
          class: MENTION_CHIP_CLASS,
        },
        // Getter, not the array: the suggestion plugin is built once at
        // editor creation, so items must read the latest mentions prop.
        suggestion: createSuggestionConfig(() => mentionsRef.current, {
          trigger,
          allowSpaces,
          placement: listPlacement,
        }),
        renderText: chipText,
        renderHTML: chipText,
      }),
    ],
    content: parseFromString(value, mentions),
    editable: !disabled,
    autofocus: autoFocus ? 'end' : false,
    onUpdate: handleUpdate,
    onFocus: () => {
      isFocused.current = true;
    },
    onBlur: () => {
      isFocused.current = false;
    },
    editorProps: {
      attributes: {
        class: cn(textareaStyles({ variant }), 'block', editorClassName),
        role: 'textbox',
        'aria-multiline': 'true',
        ...(placeholder ? { 'aria-label': placeholder } : {}),
        ...(disabled ? { 'aria-disabled': 'true' } : {}),
      },
      handleKeyDown: (view, event) => {
        const submit = onSubmitRef.current;
        if (!submit || event.key !== 'Enter' || event.isComposing) return false;
        // Only a plain Enter is bound to a new line, so Shift+Enter needs its own.
        if (event.shiftKey) return splitBlock(view.state, view.dispatch);
        // A list that is open owns Enter: it picks the highlighted row.
        if (suggestionPluginKey.getState(view.state)?.active) return false;
        event.preventDefault();
        submit();
        return true;
      },
      handlePaste: (_view, event) => {
        const files = pastedFiles(event);
        if (files.length === 0 || !onPasteFilesRef.current) return false;
        event.preventDefault();
        onPasteFilesRef.current(files);
        return true;
      },
    },
  });

  // Chips hold their label from when they were parsed, and the value holds
  // only ids, so a rename leaves the value as it was.
  const chipLabels = JSON.stringify(mentions.map((m) => [m.id, m.label]));
  const appliedChipLabels = useRef(chipLabels);

  // A new `value` or a renamed mention gives this callback a new identity, so
  // React runs it again: an outside change (a reset, a prefill, a rename)
  // lands in the editor unless the user is typing in it.
  const applyOutsideValue = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || !editor) return;
      if (editor.isEditable === !!disabled)
        editor.setEditable(!disabled, false);
      if (isFocused.current) return;
      if (
        serializeToString(editor.getJSON()) !== value ||
        appliedChipLabels.current !== chipLabels
      ) {
        editor.commands.setContent(parseFromString(value, mentionsRef.current));
        appliedChipLabels.current = chipLabels;
      }
    },
    [value, editor, disabled, chipLabels],
  );

  return (
    <EditorContent
      ref={applyOutsideValue}
      editor={editor}
      className={cn(
        'flex w-full',
        '[&_.tiptap_p.is-editor-empty:first-child::before]:text-muted-foreground [&_.tiptap_p.is-editor-empty:first-child::before]:pointer-events-none [&_.tiptap_p.is-editor-empty:first-child::before]:float-left [&_.tiptap_p.is-editor-empty:first-child::before]:h-0 [&_.tiptap_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]',
        className,
      )}
    />
  );
}
