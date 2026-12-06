'use client';

import { IconMinus, IconPlus } from '@tabler/icons-react';

import type { SetImageZoom } from '../hooks/useImageZoomState';
import {
  stepZoomBy,
  ZOOM_FIT,
  ZOOM_MAX,
  ZOOM_MIN,
  type ImageZoom,
} from '../lib/image-zoom';
import { cn } from '../lib/utils';
import { Button } from './Button';
import { Icon } from './Icon';

const GLASS_BUTTON =
  'rounded-full text-white hover:bg-white/15 hover:text-white';

export interface ImageZoomControlsProps {
  zoom: ImageZoom;
  setZoom: SetImageZoom;
}

/**
 * Zoom out / level / zoom in pill. The level button resets to fit.
 * `ImageZoomStage` floats it over the bottom edge of the picture.
 */
export function ImageZoomControls({ setZoom, zoom }: ImageZoomControlsProps) {
  const stepBy = (direction: 1 | -1) =>
    setZoom((z) => stepZoomBy(z, direction), { smooth: true });

  return (
    <span
      onClick={(e) => e.stopPropagation()}
      className="border-overlay flex cursor-auto items-center rounded-full bg-black/45 p-0.5 text-white shadow-sm backdrop-blur-md"
    >
      <Button
        variant="ghost"
        size="icon-xs"
        excludeFromTabOrder
        aria-label="Zoom out"
        className={GLASS_BUTTON}
        isDisabled={zoom.scale <= ZOOM_MIN}
        onPress={() => stepBy(-1)}
      >
        <Icon icon={IconMinus} size="xs" />
      </Button>
      <Button
        variant="ghost"
        size="xs"
        excludeFromTabOrder
        aria-label="Reset zoom"
        className={cn(GLASS_BUTTON, 'min-w-11 px-1.5 tabular-nums')}
        onPress={() => setZoom(ZOOM_FIT, { smooth: true })}
      >
        {Math.round(zoom.scale * 100)}%
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        excludeFromTabOrder
        aria-label="Zoom in"
        className={GLASS_BUTTON}
        isDisabled={zoom.scale >= ZOOM_MAX}
        onPress={() => stepBy(1)}
      >
        <Icon icon={IconPlus} size="xs" />
      </Button>
    </span>
  );
}
