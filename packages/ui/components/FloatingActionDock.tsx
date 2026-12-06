import React from 'react';

import { cn } from '../lib/utils';
import { useTimeout } from '../hooks/useTimeout';

const DURATION_MS = 200;
const EASING = 'cubic-bezier(0.165, 0.84, 0.44, 1)';

interface FloatingActionDockProps extends React.ComponentProps<'div'> {
  /** Drives the enter/exit transition. The dock unmounts once it has faded
   *  out, so a closed dock costs nothing in the DOM or the a11y tree. */
  isOpen: boolean;
  /** Names the region for screen readers — "Unsaved changes", "3 selected". */
  label: string;
  /**
   * `viewport` (the default) centers the dock on the window. `container`
   * centers it on the nearest positioned ancestor, such as a page's main
   * column beside a sidebar. That ancestor must not be the element that
   * scrolls, or the dock scrolls away with the content.
   */
  anchor?: 'viewport' | 'container';
  /** Drawn behind the bar along the bottom edge while it shows, fading in
   *  and out with it, such as an `EdgeFade` that sets the bar off the content. */
  backdrop?: React.ReactNode;
}

/**
 * Floating bar pinned to the bottom of the viewport, centered, riding above
 * the page. The pattern behind "Unsaved changes" bars and multi-select action
 * bars: it appears in response to state the user just created, offers the one
 * or two actions that resolve it, and leaves when the state does.
 *
 * Layer and motion only — what goes inside is the caller's. Pass `className`
 * to tune the surface (width, padding) rather than adding variants here.
 */
export function FloatingActionDock({
  anchor = 'viewport',
  backdrop,
  children,
  className,
  isOpen,
  label,
  style,
  ...props
}: FloatingActionDockProps) {
  const [isMounted, setIsMounted] = React.useState(isOpen);
  // Whether the mounted node has been through a style recalc in its closed
  // state, so flipping to shown plays the enter transition.
  const [hasEntered, setHasEntered] = React.useState(isOpen);
  const isShown = isOpen && hasEntered;

  if (isOpen && !isMounted) setIsMounted(true);

  // The exit is timed rather than driven by `transitionend`, which is
  // unreliable in both directions here: it never fires under reduced motion
  // (the dock would stay mounted forever), and it also fires for any child
  // transition that bubbles up — a button's hover could retire the dock
  // early.
  useTimeout(
    () => {
      setIsMounted(false);
      setHasEntered(false);
    },
    isOpen || !isMounted ? null : DURATION_MS,
  );

  // Flip to the shown state only after the closed one has been through a style
  // recalc, otherwise both land in the same frame and the dock pops in with no
  // transition at all. Reading `offsetHeight` forces that recalc synchronously;
  // a requestAnimationFrame would leave it to frame timing (and would stall
  // outright in a throttled background tab).
  const enterOnAttach = React.useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    void node.offsetHeight;
    setHasEntered(true);
  }, []);

  if (!isMounted) return null;

  return (
    <>
      {backdrop ? (
        <div
          data-slot="floating-action-dock-backdrop"
          className={cn(
            'pointer-events-none inset-x-0 bottom-0 z-30 transition-opacity motion-reduce:transition-none',
            anchor === 'viewport' ? 'fixed' : 'absolute',
            isShown ? 'opacity-100' : 'opacity-0',
          )}
          style={{ transitionDuration: `${DURATION_MS}ms` }}
        >
          {backdrop}
        </div>
      ) : null}
      <div
        data-slot="floating-action-dock"
        className={cn(
          'pointer-events-none inset-x-0 bottom-6 z-40 flex justify-center px-4',
          anchor === 'viewport' ? 'fixed' : 'absolute',
        )}
      >
        <div
          ref={enterOnAttach}
          role="region"
          aria-label={label}
          aria-hidden={!isOpen}
          // A dock usually closes because the user pressed a button inside it, so
          // during the exit the focused element is one that no longer exists as
          // far as the page is concerned. `inert` moves focus out and takes the
          // buttons with it; `aria-hidden` alone would leave focus stranded on a
          // control hidden from the very tech reading it out.
          inert={!isOpen}
          style={{
            transitionDuration: `${DURATION_MS}ms`,
            transitionTimingFunction: EASING,
            ...style,
          }}
          className={cn(
            // The list names `translate` and `scale` rather than `transform`
            // because that is what Tailwind v4 actually sets — a list naming
            // `transform` leaves the movement untransitioned and fades only.
            // Reduced motion then drops the movement but keeps that fade: it
            // still explains that something arrived or left, without the travel.
            'bg-background text-foreground shadow-300 flex origin-bottom items-center gap-4 rounded-xl py-2 pr-2 pl-4 transition-[opacity,translate,scale] motion-reduce:transition-opacity dark:border',
            isOpen ? 'pointer-events-auto' : 'pointer-events-none',
            isShown
              ? 'translate-y-0 scale-100 opacity-100'
              : 'translate-y-3 scale-[0.96] opacity-0 motion-reduce:translate-y-0 motion-reduce:scale-100',
            className,
          )}
          {...props}
        >
          {children}
        </div>
      </div>
    </>
  );
}
