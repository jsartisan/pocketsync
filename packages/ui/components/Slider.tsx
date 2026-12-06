'use client';

import type { ReactNode } from 'react';

import { useState } from 'react';

import { tv } from 'tailwind-variants';
import {
  Slider as AriaSlider,
  SliderProps as AriaSliderProps,
  composeRenderProps,
  SliderOutput,
  SliderThumb,
  SliderTrack,
} from 'react-aria-components';

import { FieldLabel } from './Field';
import { cn, focusRing } from '../lib/utils';

const trackStyles = tv({
  base: 'rounded-full bg-muted relative overflow-hidden',
  variants: {
    orientation: {
      horizontal: 'w-full h-1.5',
      vertical: 'h-full w-1.5 ml-[50%] -translate-x-[50%]',
    },
    isDisabled: {
      false: '',
      true: 'opacity-50',
    },
  },
});

const rangeStyles = tv({
  base: 'bg-primary absolute',
  variants: {
    orientation: {
      horizontal: 'h-full',
      vertical: 'w-full',
    },
  },
});

const thumbStyles = tv({
  extend: focusRing,
  base: 'size-4 group-orientation-horizontal:mt-4 group-orientation-vertical:ml-3 rounded-full bg-white border border-primary shadow-sm transition-[color,box-shadow] outline-hidden',
  variants: {
    isDragging: {
      true: 'ring-4 ring-ring/50',
    },
    isFocusVisible: {
      true: 'ring-4 ring-ring/50',
    },
    isDisabled: {
      true: 'opacity-50 pointer-events-none',
    },
  },
});

/**
 * `bar`: the whole row is the track, a bordered 36px field (32px at `sm`)
 * with the label at its left and the value at its right, a muted fill up to
 * the value and a thin line for the thumb, shown on hover, focus or drag so
 * it never cuts through the label at rest. Single thumb, horizontal only.
 */
const barStyles = tv({
  slots: {
    root: 'relative flex w-full items-center',
    track:
      'border-border group has-[[data-focus-visible]]:ring-ring/50 relative h-full w-full overflow-hidden rounded-lg border has-[[data-focus-visible]]:ring-2',
    fill: 'bg-muted pointer-events-none absolute inset-y-0 left-0',
    thumb:
      'top-1/2 h-full w-0.5 bg-foreground opacity-0 outline-hidden transition-opacity group-hover:opacity-100 group-has-[[data-focus-visible]]:opacity-100 data-[dragging]:opacity-100',
    label:
      'text-muted-foreground pointer-events-none absolute left-3 z-10 text-xs font-medium',
    output:
      'text-foreground pointer-events-none absolute right-3 z-10 flex items-center gap-1 text-xs font-medium tabular-nums',
  },
  variants: {
    size: {
      default: { root: 'h-9' },
      sm: { root: 'h-8' },
    },
    isDisabled: {
      true: {
        fill: 'hidden',
        thumb: 'bg-foreground/15',
        output: 'text-muted-foreground',
      },
      false: { track: 'cursor-ew-resize' },
    },
  },
});

export interface SliderProps<T> extends AriaSliderProps<T> {
  label?: string;
  thumbLabels?: string[];
  /** 'top' (default) stacks label and value above the track; 'side' lays
   *  label, track and value out on one row. Horizontal orientation only. */
  labelPosition?: 'top' | 'side';
  /** CSS background painted on the track, replacing the filled range. For
   *  sliders whose ends mean opposite things (cyan ↔ red) rather than less ↔
   *  more, where a fill from the left edge would misread. */
  trackBackground?: string;
  /** `default` is the label, value and thin track; `bar` is the full-width
   *  field described on `barStyles`. */
  variant?: 'default' | 'bar';
  /** `bar` only: `sm` is 32px tall, for a long stack of sliders. */
  size?: 'default' | 'sm';
  /** Draws the value in place of its `formatOptions` text, such as "50%"
   *  for a 10..100 value or a label for a disabled slider. */
  renderValue?: (value: number) => ReactNode;
}

/** The bar variant, drawn here so Slider keeps one state hook for both:
 *  the draft of a value being typed, which replaces the readout. */
function barSlider<T extends number | number[]>({
  draft,
  label,
  props,
  renderValue,
  setDraft,
  size,
  thumbLabels,
}: {
  props: AriaSliderProps<T>;
  label: string | undefined;
  renderValue: ((value: number) => ReactNode) | undefined;
  size: 'default' | 'sm';
  thumbLabels: string[] | undefined;
  draft: string | null;
  setDraft: (draft: string | null) => void;
}) {
  const isPercent = props.formatOptions?.style === 'percent';
  const editText = (value: number) =>
    String(Math.round((isPercent ? value * 100 : value) * 100) / 100);
  // A typed value lands through the slider's own state, so it is clamped
  // to the range and snapped to the step like a drag.
  const commit = (state: BarState) => {
    const typed = Number.parseFloat((draft ?? '').replace(/[^0-9.-]/g, ''));
    setDraft(null);
    if (!Number.isFinite(typed)) return;
    state.setThumbValue(0, isPercent ? typed / 100 : typed);
    props.onChangeEnd?.(state.values[0] as T);
  };
  const bar = barStyles({ isDisabled: !!props.isDisabled, size });
  return (
    <AriaSlider
      {...props}
      className={composeRenderProps(props.className, (className) =>
        bar.root({ className }),
      )}
    >
      <FieldLabel className={bar.label()}>{label}</FieldLabel>
      <SliderOutput className={bar.output()}>
        {({ state }) =>
          draft === null ? (
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Type a value for ${label ?? 'the slider'}`}
              disabled={props.isDisabled}
              className="pointer-events-auto flex cursor-text items-center gap-1 rounded-sm disabled:cursor-default"
              onClick={() => setDraft(editText(state.values[0]))}
            >
              {renderValue
                ? renderValue(state.values[0])
                : state.getThumbValueLabel(0)}
            </button>
          ) : (
            <input
              ref={selectAll}
              aria-label={`${label ?? 'Slider'} value`}
              inputMode="decimal"
              value={draft}
              className="pointer-events-auto w-16 bg-transparent text-right tabular-nums outline-none"
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => commit(state)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') commit(state);
                if (e.key === 'Escape') setDraft(null);
              }}
            />
          )
        }
      </SliderOutput>
      <SliderTrack
        className={bar.track()}
        // The track holds the pointer while pressed, so a double-click lands
        // on it: that types a value, as a click on the readout does.
        onDoubleClick={() => {
          const value = props.value ?? props.defaultValue;
          if (!props.isDisabled && typeof value === 'number') {
            setDraft(editText(value));
          }
        }}
      >
        {({ state }) => (
          <>
            <div
              className={bar.fill()}
              style={{ width: `${state.getThumbPercent(0) * 100}%` }}
            />
            <SliderThumb
              index={0}
              aria-label={thumbLabels?.[0]}
              className={bar.thumb()}
            />
          </>
        )}
      </SliderTrack>
    </AriaSlider>
  );
}

/** Selects a value field's text as it opens. A stable function, so React
 *  runs it once rather than on every keystroke. */
const selectAll = (el: HTMLInputElement | null) => el?.select();

/** The part of the slider state a typed value goes through. */
interface BarState {
  values: number[];
  setThumbValue: (index: number, value: number) => void;
}

export function Slider<T extends number | number[]>({
  label,
  labelPosition = 'top',
  renderValue,
  size = 'default',
  thumbLabels,
  trackBackground,
  variant = 'default',
  ...props
}: SliderProps<T>) {
  const inline = labelPosition === 'side';
  const [draft, setDraft] = useState<string | null>(null);
  if (variant === 'bar') {
    return barSlider({
      props,
      label,
      renderValue,
      size,
      thumbLabels,
      draft,
      setDraft,
    });
  }
  return (
    <AriaSlider
      {...props}
      className={composeRenderProps(props.className, (className) =>
        cn(
          inline
            ? 'flex w-full items-center gap-3'
            : 'orientation-horizontal:grid orientation-vertical:flex orientation-horizontal:w-full grid-cols-[1fr_auto] flex-col items-center gap-2',
          className,
        ),
      )}
    >
      <FieldLabel className={inline ? 'w-24 shrink-0 truncate' : undefined}>
        {label}
      </FieldLabel>
      <SliderOutput
        className={cn(
          'orientation-vertical:hidden text-muted-foreground text-sm font-medium tabular-nums',
          inline && 'order-last w-11 shrink-0 text-right',
        )}
      >
        {({ state }) =>
          renderValue
            ? renderValue(state.values[0])
            : state.values
                .map((_, i) => state.getThumbValueLabel(i))
                .join(' – ')
        }
      </SliderOutput>
      <SliderTrack
        className={cn(
          'group flex items-center',
          inline
            ? 'h-6 flex-1'
            : 'orientation-horizontal:h-6 orientation-vertical:w-6 orientation-vertical:h-64 col-span-2',
        )}
      >
        {({ state, ...renderProps }) => {
          const orientation = renderProps.orientation || 'horizontal';
          const isHorizontal = orientation === 'horizontal';
          const minValue = state.getThumbMinValue(0);
          const maxValue = state.getThumbMaxValue(state.values.length - 1);
          const range = maxValue - minValue;

          const fillStart =
            state.values.length > 1
              ? ((state.values[0] - minValue) / range) * 100
              : 0;
          const fillEnd =
            state.values.length > 1
              ? ((state.values[state.values.length - 1] - minValue) / range) *
                100
              : ((state.values[0] - minValue) / range) * 100;
          const fillSize = fillEnd - fillStart;

          return (
            <>
              <div
                className={trackStyles(renderProps)}
                style={
                  trackBackground ? { background: trackBackground } : undefined
                }
              >
                {!trackBackground && (
                  <div
                    className={rangeStyles({ orientation })}
                    style={
                      isHorizontal
                        ? { left: `${fillStart}%`, width: `${fillSize}%` }
                        : { bottom: `${fillStart}%`, height: `${fillSize}%` }
                    }
                  />
                )}
              </div>
              {state.values.map((_, i) => (
                <SliderThumb
                  key={i}
                  index={i}
                  aria-label={thumbLabels?.[i]}
                  className={thumbStyles}
                />
              ))}
            </>
          );
        }}
      </SliderTrack>
    </AriaSlider>
  );
}
