import { useCallback, type ComponentProps, type CSSProperties } from 'react';

import { cn } from '../lib/utils';

type Orientation = 'vertical' | 'horizontal';

/**
 * Tracks which edges of a scroller still have content past them, as
 * `data-more-start` / `data-more-end` attributes on the element. An
 * unscrolled or fully-scrolled edge carries no attribute and stays crisp.
 *
 * Scrolling, resizing and children coming and going are all handled here.
 */
function trackScrollEdges(el: HTMLElement, orientation: Orientation) {
  const sync = () => {
    const [offset, viewport, content] =
      orientation === 'vertical'
        ? [el.scrollTop, el.clientHeight, el.scrollHeight]
        : [el.scrollLeft, el.clientWidth, el.scrollWidth];
    // 1px of slack: sub-pixel scroll positions would otherwise leave an
    // edge permanently marked at rest.
    el.toggleAttribute('data-more-start', offset > 1);
    el.toggleAttribute('data-more-end', offset + viewport < content - 1);
  };

  sync();
  el.addEventListener('scroll', sync, { passive: true });
  const resize =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync);
  resize?.observe(el);
  const mutation =
    typeof MutationObserver === 'undefined' ? null : new MutationObserver(sync);
  mutation?.observe(el, { childList: true, subtree: true });
  return () => {
    el.removeEventListener('scroll', sync);
    resize?.disconnect();
    mutation?.disconnect();
  };
}

const fade = cn(
  '[mask-image:linear-gradient(var(--fade-to),black_var(--fade-inset,0px),transparent_var(--fade-inset,0px),black_calc(var(--fade-inset,0px)_+_var(--fade-start,0px)),black_calc(100%_-_var(--fade-end,0px)),transparent_100%)]',
  'data-[more-start]:[--fade-start:2rem] data-[more-end]:[--fade-end:2rem]',
  '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
);

export interface ScrollFadeProps extends ComponentProps<'div'> {
  /** Which way the content scrolls. Absent means `vertical`. */
  orientation?: Orientation;
  /**
   * Where the leading fade starts, for a scroller whose first child is pinned
   * (`sticky`): content slides under that child, so its far side is the edge
   * the fade belongs on. A number is pixels; a string is any CSS length.
   */
  startInset?: string | number;
}

/**
 * A scroller with no scrollbar, whose content fades out against an edge with
 * more to scroll to — and only that edge. Vertical, give it `min-h-0` (or a
 * height) so it can shrink and scroll inside a height-bounded parent.
 */
export function ScrollFade({
  className,
  orientation = 'vertical',
  ref,
  startInset,
  style,
  ...props
}: ScrollFadeProps) {
  const attach = useCallback(
    (node: HTMLDivElement) => {
      const untrack = trackScrollEdges(node, orientation);
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
      return () => {
        untrack();
        if (typeof ref === 'function') ref(null);
        else if (ref) ref.current = null;
      };
    },
    [orientation, ref],
  );

  return (
    <div
      ref={attach}
      data-slot="scroll-fade"
      className={cn(
        fade,
        orientation === 'vertical'
          ? 'overflow-y-auto [--fade-to:to_bottom]'
          : 'overflow-x-auto [--fade-to:to_right]',
        className,
      )}
      style={
        startInset == null
          ? style
          : ({
              ...style,
              '--fade-inset':
                typeof startInset === 'number' ? `${startInset}px` : startInset,
            } as CSSProperties)
      }
      {...props}
    />
  );
}
