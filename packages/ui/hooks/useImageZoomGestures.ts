import {
  useCallback,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

import {
  panBy,
  wheelScale,
  ZOOM_CLICK,
  ZOOM_FIT,
  zoomTo,
  type ImageZoom,
  type Point,
  type ZoomBounds,
} from '../lib/image-zoom';
import type { SetImageZoom } from './useImageZoomState';

const CLICK_SLOP = 4;

interface Gesture {
  pointers: Map<number, Point>;
  moved: boolean;
  lastPinchDistance: number;
  lastPinchMidpoint: Point;
}

interface ImageZoomGesturesOptions {
  zoom: ImageZoom;
  setZoom: SetImageZoom;
  /** From `useImageZoomState`. The frame registers its measurements here, so
   *  every zoom write is pan-clamped to them. */
  boundsRef: RefObject<(() => ZoomBounds) | null>;
}

/**
 * The pointer side of a zoomable image: wheel, trackpad pinch and touch
 * pinch zoom around the pointer, a drag pans while zoomed, and a click
 * toggles between fit and `ZOOM_CLICK` at the clicked point.
 *
 * Attach `attachFrame` to the element that clips the image, set `imageRef`
 * to the `<img>`, and spread `imageHandlers` on it.
 */
export function useImageZoomGestures({
  boundsRef,
  setZoom,
  zoom,
}: ImageZoomGesturesOptions) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const gesture = useRef<Gesture>({
    pointers: new Map(),
    moved: false,
    lastPinchDistance: 0,
    lastPinchMidpoint: { x: 0, y: 0 },
  });
  const [isDragging, setIsDragging] = useState(false);

  const bounds = (): ZoomBounds => ({
    media: {
      width: imageRef.current?.offsetWidth ?? 0,
      height: imageRef.current?.offsetHeight ?? 0,
    },
    viewport: {
      width: frameRef.current?.clientWidth ?? 0,
      height: frameRef.current?.clientHeight ?? 0,
    },
  });

  const focusFrom = (clientX: number, clientY: number): Point => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: clientX - (rect.left + rect.width / 2),
      y: clientY - (rect.top + rect.height / 2),
    };
  };

  // React registers wheel listeners as passive, and a passive handler can't
  // preventDefault the page scroll, so the frame gets a native one.
  const attachFrame = useCallback(
    (frame: HTMLDivElement) => {
      frameRef.current = frame;
      boundsRef.current = bounds;
      const handleWheel = (event: WheelEvent) => {
        event.preventDefault();
        const deltaY = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
        const focus = focusFrom(event.clientX, event.clientY);
        setZoom((previous) =>
          zoomTo(
            previous,
            wheelScale(previous.scale, deltaY, event.ctrlKey),
            focus,
            bounds(),
          ),
        );
      };
      frame.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        frame.removeEventListener('wheel', handleWheel);
        frameRef.current = null;
        boundsRef.current = null;
      };
    },
    [setZoom, boundsRef],
  );

  const pinchGeometry = () => {
    const [a, b] = [...gesture.current.pointers.values()];
    return {
      distance: Math.hypot(b.x - a.x, b.y - a.y),
      midpoint: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLImageElement>) => {
    const g = gesture.current;
    event.currentTarget.setPointerCapture(event.pointerId);
    g.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (g.pointers.size === 1) {
      g.moved = false;
      if (zoom.scale > 1) setIsDragging(true);
    } else if (g.pointers.size === 2) {
      g.moved = true;
      const { distance, midpoint } = pinchGeometry();
      g.lastPinchDistance = distance;
      g.lastPinchMidpoint = midpoint;
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLImageElement>) => {
    const g = gesture.current;
    const previous = g.pointers.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    g.pointers.set(event.pointerId, current);

    if (g.pointers.size >= 2) {
      const { distance, midpoint } = pinchGeometry();
      const ratio =
        g.lastPinchDistance > 0 ? distance / g.lastPinchDistance : 1;
      const shift = {
        x: midpoint.x - g.lastPinchMidpoint.x,
        y: midpoint.y - g.lastPinchMidpoint.y,
      };
      g.lastPinchDistance = distance;
      g.lastPinchMidpoint = midpoint;
      const b = bounds();
      setZoom((z) =>
        panBy(
          zoomTo(z, z.scale * ratio, focusFrom(midpoint.x, midpoint.y), b),
          shift.x,
          shift.y,
          b,
        ),
      );
      return;
    }

    const dx = current.x - previous.x;
    const dy = current.y - previous.y;
    if (!g.moved && Math.hypot(dx, dy) > CLICK_SLOP) g.moved = true;
    if (g.moved) {
      const b = bounds();
      setZoom((z) => (z.scale > 1 ? panBy(z, dx, dy, b) : z));
    }
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLImageElement>) => {
    const g = gesture.current;
    g.pointers.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (g.pointers.size === 0) setIsDragging(false);
  };

  const onClick = (event: ReactMouseEvent<HTMLImageElement>) => {
    event.stopPropagation();
    if (gesture.current.moved) return;
    const focus = focusFrom(event.clientX, event.clientY);
    const b = bounds();
    setZoom((z) => (z.scale > 1 ? ZOOM_FIT : zoomTo(z, ZOOM_CLICK, focus, b)), {
      smooth: true,
    });
  };

  return {
    attachFrame,
    imageRef,
    isDragging,
    imageHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onClick,
    },
  };
}
