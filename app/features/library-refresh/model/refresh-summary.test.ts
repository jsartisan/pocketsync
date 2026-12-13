import { describe, expect, it } from 'vitest';

import { summarizeRefresh } from './refresh-summary';

const failure = { file: '/lib/roms/gb/bad.zip', reason: 'corrupt', kind: 'archive' } as const;

describe('summarizeRefresh', () => {
  it('says nothing changed when the folder matches the library', () => {
    expect(summarizeRefresh({ added: 0, removed: 0, failed: [] })).toEqual({
      title: 'Library refreshed',
      description: 'No changes found.',
      hasProblems: false,
    });
  });

  it('lists games added, removed, and files that failed', () => {
    const summary = summarizeRefresh({ added: 1, removed: 3, failed: [failure] });
    expect(summary.description).toBe("1 game added, 3 games removed, 1 file couldn't be imported.");
    expect(summary.hasProblems).toBe(true);
  });
});
