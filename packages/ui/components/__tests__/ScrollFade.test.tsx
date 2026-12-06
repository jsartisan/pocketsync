import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';

import { ScrollFade } from '../ScrollFade';

// jsdom has no layout, so the scroll geometry is stubbed onto the element.
function renderScroller({
  content,
  orientation,
  viewport,
}: {
  orientation?: 'vertical' | 'horizontal';
  viewport: number;
  content: number;
}) {
  const { container } = render(
    <ScrollFade orientation={orientation}>
      <div />
    </ScrollFade>,
  );
  const el = container.querySelector<HTMLElement>('[data-slot="scroll-fade"]')!;
  const horizontal = orientation === 'horizontal';
  Object.defineProperty(el, horizontal ? 'clientWidth' : 'clientHeight', {
    value: viewport,
  });
  Object.defineProperty(el, horizontal ? 'scrollWidth' : 'scrollHeight', {
    value: content,
  });
  return el;
}

function scrollTo(el: HTMLElement, offset: { top?: number; left?: number }) {
  act(() => {
    if (offset.top != null) el.scrollTop = offset.top;
    if (offset.left != null) el.scrollLeft = offset.left;
    el.dispatchEvent(new Event('scroll'));
  });
}

function edges(el: HTMLElement) {
  return {
    start: el.hasAttribute('data-more-start'),
    end: el.hasAttribute('data-more-end'),
  };
}

describe('ScrollFade', () => {
  it('marks only the edges with more content past them', () => {
    const el = renderScroller({ viewport: 200, content: 500 });

    scrollTo(el, { top: 0 });
    expect(edges(el)).toEqual({ start: false, end: true });

    scrollTo(el, { top: 150 });
    expect(edges(el)).toEqual({ start: true, end: true });

    scrollTo(el, { top: 300 });
    expect(edges(el)).toEqual({ start: true, end: false });
  });

  it('marks neither edge when the content fits', () => {
    const el = renderScroller({ viewport: 200, content: 200 });

    scrollTo(el, { top: 0 });
    expect(edges(el)).toEqual({ start: false, end: false });
  });

  it('follows the horizontal axis when asked to', () => {
    const el = renderScroller({
      orientation: 'horizontal',
      viewport: 200,
      content: 500,
    });

    scrollTo(el, { top: 150 });
    expect(edges(el)).toEqual({ start: false, end: true });

    scrollTo(el, { left: 300 });
    expect(edges(el)).toEqual({ start: true, end: false });
  });
});
