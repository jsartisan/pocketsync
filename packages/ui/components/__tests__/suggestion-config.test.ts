import { describe, expect, it } from 'vitest';

import type { MentionItem } from '../MentionTextarea/types';

import { createSuggestionConfig } from '../MentionTextarea/suggestion-config';

describe('createSuggestionConfig', () => {
  it('reads the current mentions on every items() call, not a snapshot', () => {
    // Regression: TipTap builds the suggestion plugin once at editor
    // creation, so a captured array froze the autocomplete with the mentions
    // it mounted with when they changed without a remount.
    let mentions: MentionItem[] = [{ id: 'n_a', label: 'Product' }];
    const config = createSuggestionConfig(() => mentions);

    expect(config.items({ query: '' })).toEqual([
      { id: 'n_a', label: 'Product' },
    ]);

    mentions = [
      { id: 'n_b-Start', label: 'Frames-Start' },
      { id: 'n_b-End', label: 'Frames-End' },
    ];

    expect(config.items({ query: '' })).toEqual(mentions);
  });

  it('filters by case-insensitive substring of the label', () => {
    const config = createSuggestionConfig(() => [
      { id: 'n_a', label: 'Product-Start' },
      { id: 'n_b', label: 'Product-End' },
      { id: 'n_c', label: 'Background' },
    ]);

    expect(config.items({ query: 'start' }).map((m) => m.id)).toEqual(['n_a']);
    expect(config.items({ query: 'product' }).map((m) => m.id)).toEqual([
      'n_a',
      'n_b',
    ]);
    expect(config.items({ query: 'zzz' })).toEqual([]);
  });
});
