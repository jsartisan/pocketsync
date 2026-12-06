import { describe, expect, it } from 'vitest';

import { cardPose } from '../ImageStack';

describe('cardPose', () => {
  it('leaves the front card squared up', () => {
    expect(cardPose(0, 10, 5)).toEqual({ x: 0, rotate: 0, scale: 1 });
  });

  it('alternates sides so the front card cannot mask the pile', () => {
    expect(cardPose(1, 10, 5)).toMatchObject({ rotate: 10, x: 5 });
    expect(cardPose(2, 10, 5)).toMatchObject({ rotate: -10, x: -5 });
  });

  it('widens the splay and shrinks the card as the pile deepens', () => {
    expect(cardPose(3, 10, 5)).toEqual({ x: 10, rotate: 20, scale: 0.88 });
  });
});
