import type {
  SuggestionProps,
  SuggestionKeyDownProps,
} from '@tiptap/suggestion';

import { PluginKey } from '@tiptap/pm/state';
import { ReactRenderer } from '@tiptap/react';
import tippy, { type Instance as TippyInstance } from 'tippy.js';

import type { MentionItem } from './types';

import { SuggestionList, type SuggestionListRef } from './MentionSuggestion';

/** Names the suggestion plugin, so the editor can tell when its list is open. */
export const suggestionPluginKey = new PluginKey<{ active: boolean }>(
  'mentionSuggestion',
);

interface SuggestionOptions {
  /** The character that opens the list. */
  trigger?: string;
  /** Keep the list open while the query holds spaces. */
  allowSpaces?: boolean;
  /** Which side of the caret the list opens on. */
  placement?: 'top-start' | 'bottom-start';
}

/**
 * Suggestion options for the Mention extension. Takes a getter rather than
 * the mentions array: TipTap builds the suggestion plugin once at editor
 * creation and never re-reads the extension options, so `items` must reach
 * through to the caller's current list — otherwise the autocomplete is
 * frozen with whatever mentions existed when the editor mounted.
 */
export function createSuggestionConfig(
  getMentions: () => MentionItem[],
  {
    allowSpaces = false,
    placement = 'bottom-start',
    trigger = '@',
  }: SuggestionOptions = {},
) {
  return {
    char: trigger,
    pluginKey: suggestionPluginKey,
    allowSpaces,
    items: ({ query }: { query: string }) =>
      getMentions().filter((item) =>
        item.label.toLowerCase().includes(query.toLowerCase()),
      ),

    render: () => {
      let renderer: ReactRenderer<SuggestionListRef> | null = null;
      let popup: TippyInstance[] | null = null;

      return {
        onStart: (props: SuggestionProps) => {
          renderer = new ReactRenderer(SuggestionList, {
            props: { ...props, trigger },
            editor: props.editor,
          });

          popup = tippy('body', {
            getReferenceClientRect: props.clientRect as () => DOMRect,
            appendTo: () => document.body,
            content: renderer.element,
            showOnCreate: true,
            interactive: true,
            trigger: 'manual',
            placement,
            // Fixed to the window: anchored to the page, a list that opens
            // upward is placed from the page's bottom edge and lands far off
            // screen when the page behind it is long.
            popperOptions: { strategy: 'fixed' },
          });
        },

        onUpdate: (props: SuggestionProps) => {
          renderer?.updateProps({ ...props, trigger });
          popup?.[0]?.setProps({
            getReferenceClientRect: props.clientRect as () => DOMRect,
          });
        },

        onKeyDown: (props: SuggestionKeyDownProps) => {
          if (props.event.key === 'Escape') {
            popup?.[0]?.hide();
            return true;
          }
          return renderer?.ref?.onKeyDown(props) ?? false;
        },

        onExit: () => {
          popup?.[0]?.destroy();
          renderer?.destroy();
        },
      };
    },
  };
}
