'use client';

import type { ReactNode } from 'react';

import {
  ColorArea,
  ColorField,
  ColorSlider,
  ColorThumb,
  Input,
  parseColor,
  SliderTrack,
  type Color,
} from 'react-aria-components';

import { cn } from '../lib/utils';

export interface ColorPickerProps {
  /** A `#rrggbb` colour. */
  value: string;
  /** Called with the new `#rrggbb` colour while dragging and on each edit. */
  onChange: (color: string) => void;
  /** Called once a colour is chosen: the area let go, or a hex entered.
   *  The hue slider only steers, so it does not call this. */
  onChangeEnd?: (color: string) => void;
  /** A control beside the hex field, such as an eyedropper. */
  fieldAction?: ReactNode;
  className?: string;
}

const thumbClass =
  'size-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4),0_1px_3px_rgb(0_0_0/0.4)] data-[focus-visible]:size-5';

const toColor = (value: string): Color => {
  try {
    return parseColor(value).toFormat('hsb');
  } catch {
    return parseColor('#000000').toFormat('hsb');
  }
};

/**
 * A full colour picker inline: a saturation and brightness area, a hue
 * slider and a hex field. For a swatch that opens one, compose it in a
 * `Popover`.
 */
export function ColorPicker({
  className,
  fieldAction,
  onChange,
  onChangeEnd,
  value,
}: ColorPickerProps) {
  const color = toColor(value);
  const hex = (next: Color) => next.toString('hex').toLowerCase();
  const emit = (next: Color | null) => {
    if (next) onChange(hex(next));
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <ColorArea
        aria-label="Saturation and brightness"
        value={color}
        onChange={emit}
        onChangeEnd={(next) => onChangeEnd?.(hex(next))}
        xChannel="saturation"
        yChannel="brightness"
        className="h-40 w-full rounded-md"
      >
        <ColorThumb className={thumbClass} />
      </ColorArea>
      <ColorSlider aria-label="Hue" channel="hue" value={color} onChange={emit}>
        <SliderTrack className="h-3 w-full rounded-full">
          <ColorThumb className={cn(thumbClass, 'top-1/2')} />
        </SliderTrack>
      </ColorSlider>
      <div className="flex gap-2">
        <ColorField
          aria-label="Hex colour"
          value={color}
          onChange={(next) => {
            emit(next);
            if (next) onChangeEnd?.(hex(next));
          }}
          className="flex flex-1"
        >
          <Input className="border-input bg-background focus-visible:ring-ring h-8 w-full rounded-md border px-2 font-mono text-xs uppercase outline-none focus-visible:ring-2" />
        </ColorField>
        {fieldAction}
      </div>
    </div>
  );
}
