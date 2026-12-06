import { describe, expect, it } from 'vitest';

import { getPaginationItems } from '../pagination';

describe('getPaginationItems', () => {
  it('lists every page when the count fits without ellipsis', () => {
    expect(getPaginationItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(getPaginationItems(4, 1)).toEqual([1]);
  });

  it('shows a trailing ellipsis when near the start', () => {
    expect(getPaginationItems(1, 20)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 20]);
    expect(getPaginationItems(3, 20)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 20]);
  });

  it('shows a leading ellipsis when near the end', () => {
    expect(getPaginationItems(20, 20)).toEqual([
      1,
      'ellipsis',
      16,
      17,
      18,
      19,
      20,
    ]);
  });

  it('shows both ellipses when in the middle', () => {
    expect(getPaginationItems(10, 20)).toEqual([
      1,
      'ellipsis',
      9,
      10,
      11,
      'ellipsis',
      20,
    ]);
  });

  it('clamps an out-of-range page without inventing pages', () => {
    const items = getPaginationItems(99, 20);
    expect(items[0]).toBe(1);
    expect(items[items.length - 1]).toBe(20);
    expect(items.every((i) => i === 'ellipsis' || (i >= 1 && i <= 20))).toBe(
      true,
    );
  });
});
