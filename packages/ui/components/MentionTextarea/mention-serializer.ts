import type { JSONContent } from '@tiptap/core';

import type { MentionItem } from './types';

/**
 * Serialize a TipTap JSON document to a plain string.
 * Mention nodes become `{{id}}`, text nodes become their text content.
 */
export function serializeToString(doc: JSONContent): string {
  if (!doc.content) return '';

  return doc.content
    .map((block) => {
      if (!block.content) return '';
      return block.content
        .map((node) => {
          if (node.type === 'mention') {
            return `{{${node.attrs?.id ?? ''}}}`;
          }
          return node.text ?? '';
        })
        .join('');
    })
    .join('\n');
}

/**
 * Parse a serialized string into a TipTap JSON document.
 * `{{id}}` tokens are resolved against the mentions list and turned into
 * mention nodes. Unresolved tokens are left as plain text.
 */
export function parseFromString(
  str: string,
  mentions: MentionItem[],
): JSONContent {
  const mentionMap = new Map(mentions.map((m) => [m.id, m]));
  const lines = str.split('\n');

  return {
    type: 'doc',
    content: lines.map((line) => ({
      type: 'paragraph',
      content: parseLine(line, mentionMap),
    })),
  };
}

function parseLine(
  line: string,
  mentionMap: Map<string, MentionItem>,
): JSONContent[] {
  const nodes: JSONContent[] = [];
  const regex = /\{\{([^}]+)\}\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({ type: 'text', text: line.slice(lastIndex, match.index) });
    }

    const id = match[1];
    const mention = mentionMap.get(id);

    if (mention) {
      nodes.push({
        type: 'mention',
        attrs: { id: mention.id, label: mention.label },
      });
    } else {
      nodes.push({ type: 'text', text: match[0] });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push({ type: 'text', text: line.slice(lastIndex) });
  }

  if (nodes.length === 0) {
    return [];
  }

  return nodes;
}
