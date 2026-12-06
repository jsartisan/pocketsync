'use client';

import * as React from 'react';
import { tv } from 'tailwind-variants';
import {
  Tooltip as AriaTooltip,
  TooltipProps as AriaTooltipProps,
  TooltipTrigger as AriaTooltipTrigger,
  composeRenderProps,
  OverlayArrow,
  TooltipTriggerComponentProps,
} from 'react-aria-components';

export interface TooltipProps extends Omit<AriaTooltipProps, 'children'> {
  children: React.ReactNode;
}

const tooltipStyles = tv({
  base: 'group bg-foreground text-background z-50 w-fit rounded-md px-3 py-1.5 text-xs text-balance data-[placement=top]:origin-bottom data-[placement=bottom]:origin-top data-[placement=left]:origin-right data-[placement=right]:origin-left',
  variants: {
    isEntering: {
      true: 'animate-in fade-in-0 ease-out motion-safe:zoom-in-95 motion-safe:data-[placement=bottom]:slide-in-from-top-1 motion-safe:data-[placement=top]:slide-in-from-bottom-1 motion-safe:data-[placement=left]:slide-in-from-right-1 motion-safe:data-[placement=right]:slide-in-from-left-1',
    },
    isExiting: {
      true: 'animate-out fade-out-0 ease-out duration-100 motion-safe:zoom-out-95 motion-safe:data-[placement=bottom]:slide-out-to-top-1 motion-safe:data-[placement=top]:slide-out-to-bottom-1 motion-safe:data-[placement=left]:slide-out-to-right-1 motion-safe:data-[placement=right]:slide-out-to-left-1',
    },
  },
});

function Tooltip({ children, ...props }: TooltipProps) {
  return (
    <AriaTooltip
      {...props}
      data-slot="tooltip-content"
      offset={10}
      className={composeRenderProps(props.className, (className, renderProps) =>
        tooltipStyles({ ...renderProps, className }),
      )}
    >
      <OverlayArrow>
        <svg
          width={8}
          height={8}
          viewBox="0 0 8 8"
          className="fill-foreground group-data-[placement=bottom]:rotate-180 group-data-[placement=left]:-rotate-90 group-data-[placement=right]:rotate-90 forced-colors:fill-[Canvas] forced-colors:stroke-[ButtonBorder]"
        >
          <path d="M0 0 L4 4 L8 0" />
        </svg>
      </OverlayArrow>
      {children}
    </AriaTooltip>
  );
}

/**
 * RAC TooltipTrigger with both delays removed:
 * - `delay`: RAC waits 1500ms of motionless hover before opening, which reads
 *   as a tooltip that simply doesn't work (keyboard focus skips the warmup,
 *   so it appears broken on hover only). Almost every tooltip wants 0, so
 *   it's the default here rather than a prop everyone must remember.
 * - `closeDelay`: hide as soon as the pointer leaves.
 *
 * Pass an explicit `delay` when a tooltip should hold back — dense or
 * self-explanatory controls where instant tooltips would be noisy.
 */
function TooltipTrigger({
  closeDelay = 0,
  delay = 0,
  ...props
}: TooltipTriggerComponentProps) {
  return (
    <AriaTooltipTrigger closeDelay={closeDelay} delay={delay} {...props} />
  );
}

export { Tooltip, TooltipTrigger };
