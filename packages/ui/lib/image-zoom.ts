/**
 * Pure zoom/pan model for a zoomable image. Offsets are in viewport
 * pixels relative to the frame center; the image is rendered as
 * `translate(x, y) scale(scale)` around its own center, so scale 1 with a
 * zero offset is the fitted image.
 */
export interface ImageZoom {
  scale: number;
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface ZoomBounds {
  /** Fitted (unscaled) media size. */
  media: Size;
  /** The stage the media is clipped to — larger than `media` on at least
   *  one axis unless the picture fits the stage exactly. */
  viewport: Size;
}

export interface Point {
  x: number;
  y: number;
}

export const ZOOM_FIT: ImageZoom = { scale: 1, x: 0, y: 0 };
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 8;
/** Scale a click on the fitted image jumps to. */
export const ZOOM_CLICK = 2.5;

const ZOOM_STEPS = [1, 1.5, 2, 3, 4, 6, 8];
const STEP_EPSILON = 1e-6;

export function clampScale(scale: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
}

/** Next discrete step for the +/- controls. */
export function stepZoom(scale: number, direction: 1 | -1): number {
  if (direction > 0) {
    return ZOOM_STEPS.find((step) => step > scale + STEP_EPSILON) ?? ZOOM_MAX;
  }
  return (
    [...ZOOM_STEPS].reverse().find((step) => step < scale - STEP_EPSILON) ??
    ZOOM_MIN
  );
}

/** Scale after a wheel tick. Trackpad pinch arrives as ctrl+wheel with small
 *  deltas, so it gets a steeper curve than a mouse wheel notch (~100). */
export function wheelScale(
  scale: number,
  deltaY: number,
  isPinch: boolean,
): number {
  return clampScale(scale * Math.exp(-deltaY * (isPinch ? 0.01 : 0.002)));
}

/** Per axis: no pan while the scaled media still fits the stage (it stays
 *  centered), and no gap at either edge once it overflows. */
export function constrainPan(zoom: ImageZoom, bounds: ZoomBounds): ImageZoom {
  const clampAxis = (offset: number, media: number, viewport: number) => {
    const overflow = Math.max(0, (media * zoom.scale - viewport) / 2);
    if (overflow === 0) return 0;
    return Math.min(overflow, Math.max(-overflow, offset));
  };
  return {
    scale: zoom.scale,
    x: clampAxis(zoom.x, bounds.media.width, bounds.viewport.width),
    y: clampAxis(zoom.y, bounds.media.height, bounds.viewport.height),
  };
}

/** Zooms to `scale` keeping the media point under `focus` (frame-center
 *  relative) where it is, then constrains the pan. */
export function zoomTo(
  zoom: ImageZoom,
  scale: number,
  focus: Point,
  bounds: ZoomBounds,
): ImageZoom {
  const next = clampScale(scale);
  const ratio = next / zoom.scale;
  return constrainPan(
    {
      scale: next,
      x: focus.x - (focus.x - zoom.x) * ratio,
      y: focus.y - (focus.y - zoom.y) * ratio,
    },
    bounds,
  );
}

export function panBy(
  zoom: ImageZoom,
  dx: number,
  dy: number,
  bounds: ZoomBounds,
): ImageZoom {
  return constrainPan({ ...zoom, x: zoom.x + dx, y: zoom.y + dy }, bounds);
}

/** One press of the +/- controls: the next discrete step, with the pan
 *  scaled so the point at the frame center stays there. */
export function stepZoomBy(zoom: ImageZoom, direction: 1 | -1): ImageZoom {
  const scale = stepZoom(zoom.scale, direction);
  const ratio = scale / zoom.scale;
  return { scale, x: zoom.x * ratio, y: zoom.y * ratio };
}
