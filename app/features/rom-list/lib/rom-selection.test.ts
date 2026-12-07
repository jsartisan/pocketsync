import { describe, expect, it } from 'vitest';

import { rowClickResult, type RowClickResult } from './rom-selection';

const ids = ['a', 'b', 'c', 'd', 'e'];
const plain = { toggle: false, range: false };
const toggle = { toggle: true, range: false };
const range = { toggle: false, range: true };

const selectedSet = (result: RowClickResult) =>
  result.kind === 'select' ? new Set(result.ids) : result;

describe('rowClickResult', () => {
  it('opens the clicked game on a plain click, whatever is selected', () => {
    expect(rowClickResult([], ids, 'c', plain)).toEqual({ kind: 'open', id: 'c' });
    expect(rowClickResult(['a', 'b'], ids, 'c', plain)).toEqual({ kind: 'open', id: 'c' });
  });

  it('toggles a row with Ctrl or Cmd', () => {
    expect(rowClickResult(['a'], ids, 'c', toggle)).toEqual({ kind: 'select', ids: ['a', 'c'] });
    expect(rowClickResult(['a', 'c'], ids, 'c', toggle)).toEqual({ kind: 'select', ids: ['a'] });
  });

  it('selects the run from the last selected row with Shift, in either direction', () => {
    expect(selectedSet(rowClickResult(['b'], ids, 'd', range))).toEqual(new Set(['b', 'c', 'd']));
    expect(selectedSet(rowClickResult(['d'], ids, 'a', range))).toEqual(
      new Set(['a', 'b', 'c', 'd'])
    );
  });

  it('extends a later Shift-click from the same anchor', () => {
    const first = rowClickResult(['b'], ids, 'd', range);
    if (first.kind !== 'select') throw new Error('expected a selection');
    expect(selectedSet(rowClickResult(first.ids, ids, 'e', range))).toEqual(
      new Set(['b', 'c', 'd', 'e'])
    );
  });

  it('selects just the clicked row on Shift when nothing is selected', () => {
    expect(rowClickResult([], ids, 'c', range)).toEqual({ kind: 'select', ids: ['c'] });
  });
});
