import { describe, expect, it } from 'vitest';

import { selectionAfterClick } from './rom-selection';

const ids = ['a', 'b', 'c', 'd', 'e'];
const plain = { toggle: false, range: false };

describe('selectionAfterClick', () => {
  it('selects only the clicked row', () => {
    expect(selectionAfterClick(['a', 'b'], ids, 'c', plain)).toEqual(['c']);
  });

  it('clears the selection when the only selected row is clicked again', () => {
    expect(selectionAfterClick(['c'], ids, 'c', plain)).toEqual([]);
  });

  it('toggles a row with Ctrl or Cmd', () => {
    const toggle = { toggle: true, range: false };
    expect(selectionAfterClick(['a'], ids, 'c', toggle)).toEqual(['a', 'c']);
    expect(selectionAfterClick(['a', 'c'], ids, 'c', toggle)).toEqual(['a']);
  });

  it('selects the run from the last selected row with Shift, in either direction', () => {
    const range = { toggle: false, range: true };
    expect(new Set(selectionAfterClick(['b'], ids, 'd', range))).toEqual(new Set(['b', 'c', 'd']));
    expect(new Set(selectionAfterClick(['d'], ids, 'a', range))).toEqual(
      new Set(['a', 'b', 'c', 'd'])
    );
  });

  it('extends a later Shift-click from the same anchor', () => {
    const range = { toggle: false, range: true };
    const first = selectionAfterClick(['b'], ids, 'd', range);
    expect(new Set(selectionAfterClick(first, ids, 'e', range))).toEqual(
      new Set(['b', 'c', 'd', 'e'])
    );
  });

  it('selects just the clicked row on Shift when nothing is selected', () => {
    expect(selectionAfterClick([], ids, 'c', { toggle: false, range: true })).toEqual(['c']);
  });
});
