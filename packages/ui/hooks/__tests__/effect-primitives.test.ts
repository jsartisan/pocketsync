import { render, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useDocumentEvent, useWindowEvent } from '../useGlobalEvent';
import { useInterval } from '../useInterval';
import { useMountEffect } from '../useMountEffect';
import { useTimeout } from '../useTimeout';

afterEach(() => vi.useRealTimers());

describe('useMountEffect', () => {
  it('runs once across rerenders and cleans up on unmount', () => {
    const cleanup = vi.fn();
    const effect = vi.fn(() => cleanup);
    const { rerender, unmount } = renderHook(() => useMountEffect(effect));
    rerender();
    rerender();
    expect(effect).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});

describe('useWindowEvent / useDocumentEvent', () => {
  it('calls the latest handler and stops when disabled or unmounted', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ handler, enabled }) => useWindowEvent('keydown', handler, { enabled }),
      { initialProps: { handler: first, enabled: true } },
    );
    rerender({ handler: second, enabled: true });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'Escape' }),
    );

    rerender({ handler: second, enabled: false });
    window.dispatchEvent(new KeyboardEvent('keydown'));
    expect(second).toHaveBeenCalledTimes(1);

    rerender({ handler: second, enabled: true });
    unmount();
    window.dispatchEvent(new KeyboardEvent('keydown'));
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('ignores an event fired in the commit that disables it, before effects flush', () => {
    const handler = vi.fn();
    function Listener({ enabled }: { enabled: boolean }) {
      useDocumentEvent('paste', handler, { enabled });
      return enabled
        ? null
        : createElement('div', {
            ref: () => document.dispatchEvent(new Event('paste')),
          });
    }
    const { rerender } = render(createElement(Listener, { enabled: true }));

    rerender(createElement(Listener, { enabled: false }));

    expect(handler).not.toHaveBeenCalled();
  });

  it('listens on document', () => {
    const handler = vi.fn();
    renderHook(() => useDocumentEvent('paste', handler));
    document.dispatchEvent(new Event('paste'));
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('useInterval', () => {
  it('ticks the latest callback and stops on null', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(
      ({ callback, delay }) => useInterval(callback, delay),
      { initialProps: { callback: first, delay: 100 as number | null } },
    );
    vi.advanceTimersByTime(250);
    expect(first).toHaveBeenCalledTimes(2);
    rerender({ callback: second, delay: 100 });
    vi.advanceTimersByTime(100);
    expect(second).toHaveBeenCalledTimes(1);
    rerender({ callback: second, delay: null });
    vi.advanceTimersByTime(500);
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('useTimeout', () => {
  it('fires once after the delay and not at all when cancelled', () => {
    vi.useFakeTimers();
    const callback = vi.fn();
    const { rerender } = renderHook(
      ({ delay }) => useTimeout(callback, delay),
      {
        initialProps: { delay: 100 as number | null },
      },
    );
    vi.advanceTimersByTime(500);
    expect(callback).toHaveBeenCalledTimes(1);

    rerender({ delay: 200 });
    rerender({ delay: null });
    vi.advanceTimersByTime(500);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('restarts when the restart key changes', () => {
    vi.useFakeTimers();
    const callback = vi.fn();
    const { rerender } = renderHook(
      ({ key }) => useTimeout(callback, 100, key),
      { initialProps: { key: 'a' } },
    );
    vi.advanceTimersByTime(80);
    rerender({ key: 'b' });
    vi.advanceTimersByTime(80);
    expect(callback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
