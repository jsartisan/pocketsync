'use client';

import {
  useCallback,
  useState,
  type CSSProperties,
  type ReactEventHandler,
  type RefObject,
} from 'react';

import { useImageZoomGestures } from '../hooks/useImageZoomGestures';
import type { SetImageZoom } from '../hooks/useImageZoomState';
import type { ImageZoom, ZoomBounds } from '../lib/image-zoom';
import { cn } from '../lib/utils';
import { ImageZoomControls } from './ImageZoomControls';

const ZOOM_PILL_INSET = 12;

export interface ImageZoomStageProps {
  src: string;
  alt: string;
  /** The four values `useImageZoomState` returns. */
  zoom: ImageZoom;
  setZoom: SetImageZoom;
  zoomSmooth: boolean;
  boundsRef: RefObject<(() => ZoomBounds) | null>;
  /** Remounts the `<img>` when it changes. Defaults to `src`. Pass the
   *  stable source when `src` swaps a preview for the original. */
  imageKey?: string;
  /** Runs when the `<img>` mounts and returns its cleanup. */
  attachImage?: (image: HTMLImageElement) => () => void;
  imageClassName?: string;
  imageStyle?: CSSProperties;
  onLoad?: ReactEventHandler<HTMLImageElement>;
  onError?: ReactEventHandler<HTMLImageElement>;
  className?: string;
}

/**
 * A picture that zooms inside its frame. Wheel, trackpad pinch and touch
 * pinch zoom around the pointer, a drag pans while zoomed, and a click
 * toggles between fit and zoomed at the clicked point. The frame fills its
 * parent and clips the zoomed picture. The zoom pill floats just inside the
 * visible bottom edge of the picture and shows while the pointer is over the
 * picture.
 */
export function ImageZoomStage({
  alt,
  attachImage,
  boundsRef,
  className,
  imageClassName,
  imageKey,
  imageStyle,
  onError,
  onLoad,
  setZoom,
  src,
  zoom,
  zoomSmooth,
}: ImageZoomStageProps) {
  const gestures = useImageZoomGestures({ boundsRef, setZoom, zoom });
  const { imageRef } = gestures;
  const [isOverImage, setIsOverImage] = useState(false);
  const [isOverPill, setIsOverPill] = useState(false);
  const [heights, setHeights] = useState({ media: 0, frame: 0 });

  const attach = useCallback(
    (image: HTMLImageElement) => {
      imageRef.current = image;
      const detach = attachImage?.(image);
      const frame = image.parentElement!;
      let observer: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        const measure = () =>
          setHeights({ media: image.offsetHeight, frame: frame.clientHeight });
        measure();
        observer = new ResizeObserver(measure);
        observer.observe(frame);
        observer.observe(image);
      }
      return () => {
        observer?.disconnect();
        detach?.();
        imageRef.current = null;
      };
    },
    [attachImage, imageRef],
  );

  const isZoomed = zoom.scale > 1;
  const pillBottom =
    Math.max(0, (heights.frame - heights.media * zoom.scale) / 2 - zoom.y) +
    ZOOM_PILL_INSET;

  return (
    <div
      ref={gestures.attachFrame}
      className={cn(
        '@container-[size] relative flex size-full items-center justify-center overflow-hidden rounded-2xl',
        className,
      )}
    >
      <img
        ref={attach}
        key={imageKey ?? src}
        src={src}
        alt={alt}
        draggable={false}
        onLoad={onLoad}
        onError={onError}
        onPointerEnter={() => setIsOverImage(true)}
        onPointerLeave={() => setIsOverImage(false)}
        {...gestures.imageHandlers}
        className={cn(
          'block max-h-full max-w-full touch-none rounded-2xl object-contain select-none',
          isZoomed
            ? gestures.isDragging
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : 'cursor-zoom-in',
          zoomSmooth && 'transition-transform duration-200 ease-out',
          imageClassName,
        )}
        style={{
          transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`,
          ...imageStyle,
        }}
      />
      <div
        onPointerEnter={() => setIsOverPill(true)}
        onPointerLeave={() => setIsOverPill(false)}
        className={cn(
          'absolute left-1/2 -translate-x-1/2 transition-opacity duration-150 has-focus-visible:opacity-100',
          isOverImage || isOverPill ? 'opacity-100' : 'opacity-0',
          zoomSmooth && 'transition-[bottom,opacity] duration-200 ease-out',
        )}
        style={{ bottom: pillBottom }}
      >
        <ImageZoomControls zoom={zoom} setZoom={setZoom} />
      </div>
    </div>
  );
}
