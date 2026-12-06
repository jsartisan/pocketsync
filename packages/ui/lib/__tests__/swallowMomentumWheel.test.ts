// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { swallowMomentumWheel } from '../swallowMomentumWheel';

function wheel() {
  const event = new WheelEvent('wheel', { cancelable: true, deltaY: 10 });
  document.body.dispatchEvent(event);
  return event.defaultPrevented;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('swallowMomentumWheel', () => {
  it('swallows a coasting stream and lets go once it has been idle', () => {
    swallowMomentumWheel();

    for (let i = 0; i < 8; i++) {
      vi.advanceTimersByTime(50);
      expect(wheel()).toBe(true);
    }

    vi.advanceTimersByTime(200);
    expect(wheel()).toBe(false);
  });

  it('lets go when nothing arrives at all', () => {
    swallowMomentumWheel();
    vi.advanceTimersByTime(200);
    expect(wheel()).toBe(false);
  });

  it('never outlives the hard cap', () => {
    swallowMomentumWheel();
    for (let i = 0; i < 40; i++) {
      vi.advanceTimersByTime(50);
      wheel();
    }
    expect(wheel()).toBe(false);
  });

  it('can be cancelled early', () => {
    const cancel = swallowMomentumWheel();
    cancel();
    expect(wheel()).toBe(false);
  });
});
