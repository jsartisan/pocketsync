'use client';

import {
  useCallback,
  useRef,
  useState,
  type ClipboardEventHandler,
  type ComponentProps,
  type KeyboardEventHandler,
  type RefObject,
} from 'react';

import { cn } from '../../lib/utils';
import { InputGroupTextarea } from '../InputGroup';
import { usePromptInputAttachments } from './PromptInput';

export type PromptInputTextareaProps = ComponentProps<
  typeof InputGroupTextarea
>;

const FADE = '1.25rem';

function useScrollFade(ref: RefObject<HTMLTextAreaElement | null>) {
  return useCallback(() => {
    const el = ref.current;
    if (!el) return;
    // 1px of slack: sub-pixel scroll positions would otherwise leave a fade
    // permanently on at rest.
    const canScrollUp = el.scrollTop > 1;
    const canScrollDown = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    el.style.setProperty('--prompt-fade-start', canScrollUp ? FADE : '0px');
    el.style.setProperty(
      '--prompt-fade-end',
      canScrollDown ? `calc(100% - ${FADE})` : '100%',
    );
  }, [ref]);
}

export const PromptInputTextarea = ({
  className,
  placeholder = 'What would you like to know?',
  ref,
  ...props
}: PromptInputTextareaProps) => {
  const attachments = usePromptInputAttachments();
  const [isComposing, setIsComposing] = useState(false);
  const innerRef = useRef<HTMLTextAreaElement>(null);
  const syncFade = useScrollFade(innerRef);

  const composedRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      innerRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
      syncFade();
    },
    [ref, syncFade],
  );

  const handleKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = (e) => {
    if (e.key === 'Enter') {
      if (isComposing || e.nativeEvent.isComposing) {
        return;
      }
      if (e.shiftKey) {
        return;
      }
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }

    if (
      e.key === 'Backspace' &&
      e.currentTarget.value === '' &&
      attachments.files.length > 0
    ) {
      e.preventDefault();
      const lastAttachment = attachments.files.at(-1);
      if (lastAttachment) {
        attachments.remove(lastAttachment.id);
      }
    }
  };

  const handlePaste: ClipboardEventHandler<HTMLTextAreaElement> = (event) => {
    const items = event.clipboardData?.items;

    if (!items) {
      return;
    }

    const files: File[] = [];

    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) {
          files.push(file);
        }
      }
    }

    if (files.length > 0) {
      event.preventDefault();
      attachments.add(files);
    }
  };

  return (
    <InputGroupTextarea
      // Starts at exactly one line and grows with the content, the way a chat
      // composer should: a four-line box standing empty reads as a form field,
      // not a message bar. `field-sizing-content` does the growing; `rows={1}`
      // is the floor for engines that don't support it yet, so they degrade to
      // a single scrolling line rather than a stuck four-line block.
      className={cn(
        // `min-w-0` so the textarea can shrink: with inline tools it shares a
        // flex row with them, and `flex-1`'s default `min-width: auto` would
        // otherwise push them past the composer's right edge.
        'field-sizing-content max-h-48 min-h-[1lh] min-w-0',
        '[mask-image:linear-gradient(transparent_0%,black_var(--prompt-fade-start,0px),black_var(--prompt-fade-end,100%),transparent_100%)]',
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
      name="message"
      ref={composedRef}
      rows={1}
      onScroll={(e) => {
        syncFade();
        props.onScroll?.(e);
      }}
      onInput={(e) => {
        syncFade();
        props.onInput?.(e);
      }}
      onCompositionEnd={() => setIsComposing(false)}
      onCompositionStart={() => setIsComposing(true)}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      placeholder={placeholder}
      {...props}
    />
  );
};
