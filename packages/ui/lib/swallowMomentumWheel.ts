const MOMENTUM_IDLE_MS = 150;
const MOMENTUM_MAX_MS = 1500;

/**
 * Trackpad momentum outlives an image viewer: after the fingers lift, macOS keeps
 * emitting wheel events with decaying deltas for up to a second or so. While
 * the dialog is open those are consumed by the image's zoom handler; the
 * moment it closes they fall through to the page underneath and scroll it.
 *
 * Installs a capturing, non-passive wheel listener that swallows events until
 * the stream has been idle for `MOMENTUM_IDLE_MS` (or `MOMENTUM_MAX_MS` has
 * passed), then removes itself. Returns a cancel function.
 */
export function swallowMomentumWheel(target: EventTarget = document) {
  let idle: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    clearTimeout(idle);
    clearTimeout(cap);
    target.removeEventListener('wheel', swallow, true);
  };
  const armIdle = () => {
    clearTimeout(idle);
    idle = setTimeout(stop, MOMENTUM_IDLE_MS);
  };
  const swallow = (event: Event) => {
    event.preventDefault();
    armIdle();
  };
  const cap = setTimeout(stop, MOMENTUM_MAX_MS);

  target.addEventListener('wheel', swallow, { capture: true, passive: false });
  armIdle();
  return stop;
}
