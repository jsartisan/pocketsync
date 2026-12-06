import { useCallback, useRef, useState } from 'react';

import {
  constrainPan,
  ZOOM_FIT,
  type ImageZoom,
  type ZoomBounds,
} from '../lib/image-zoom';

export interface SetImageZoomOptions {
  /** Animate to the new state — for discrete jumps (click, buttons, keys),
   *  not for continuous gestures (wheel, drag, pinch). */
  smooth?: boolean;
}

export type SetImageZoom = (
  update: ImageZoom | ((previous: ImageZoom) => ImageZoom),
  options?: SetImageZoomOptions,
) => void;

interface ZoomEntry {
  key: string;
  zoom: ImageZoom;
  smooth: boolean;
}

/**
 * Zoom state scoped to one displayed source: the moment `resetKey` changes
 * (navigation, a version override) the zoom reads as fit again, in the same
 * render — no frame where the next image appears at the old zoom.
 *
 * While the view registers its measurements in `boundsRef`, every write is
 * pan-clamped to them, whichever control made it.
 */
export function useImageZoomState(resetKey: string) {
  const boundsRef = useRef<(() => ZoomBounds) | null>(null);
  const [entry, setEntry] = useState<ZoomEntry>({
    key: resetKey,
    zoom: ZOOM_FIT,
    smooth: false,
  });
  const isCurrent = entry.key === resetKey;

  const setZoom = useCallback<SetImageZoom>(
    (update, options) => {
      setEntry((previous) => {
        const base = previous.key === resetKey ? previous.zoom : ZOOM_FIT;
        const next = typeof update === 'function' ? update(base) : update;
        const bounds = boundsRef.current?.();
        return {
          key: resetKey,
          zoom: bounds ? constrainPan(next, bounds) : next,
          smooth: options?.smooth ?? false,
        };
      });
    },
    [resetKey],
  );

  return {
    zoom: isCurrent ? entry.zoom : ZOOM_FIT,
    setZoom,
    zoomSmooth: isCurrent && entry.smooth,
    boundsRef,
  };
}
