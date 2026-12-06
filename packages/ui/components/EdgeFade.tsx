'use client';

import { cn } from '../lib/utils';

/**
 * Stacked blurs, strongest at the edge: each reaches less far in than the
 * one before, so the blur ramps up toward the edge instead of stepping.
 */
const BLUR_LAYERS = [
  { blur: 1, reach: 100 },
  { blur: 2, reach: 75 },
  { blur: 4, reach: 50 },
  { blur: 8, reach: 30 },
] as const;

const SIDES = {
  top: { toward: 'to bottom', place: 'inset-x-0 top-0' },
  bottom: { toward: 'to top', place: 'inset-x-0 bottom-0' },
  left: { toward: 'to right', place: 'inset-y-0 left-0' },
  right: { toward: 'to left', place: 'inset-y-0 right-0' },
} as const;

export interface EdgeFadeProps {
  /** The edge it sits on; the blur and the colour are strongest there. */
  side: keyof typeof SIDES;
  /** The colour content fades into: the surface behind it. */
  color?: string;
  /** Its reach in from the edge, such as `w-80` or `h-32`, and its layer. */
  className?: string;
}

/**
 * A progressive blur with a gradient over it, absolutely placed on one edge
 * of its positioned parent. Content under it blurs and fades into `color`,
 * so it reads as running on past the edge, or recedes behind something that
 * floats there.
 */
export function EdgeFade({
  className,
  color = 'var(--color-card)',
  side,
}: EdgeFadeProps) {
  const { place, toward } = SIDES[side];
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute', place, className)}
    >
      {BLUR_LAYERS.map(({ blur, reach }) => (
        <div
          key={blur}
          className="absolute inset-0"
          style={{
            backdropFilter: `blur(${blur}px)`,
            maskImage: `linear-gradient(${toward}, black ${reach / 3}%, transparent ${reach}%)`,
          }}
        />
      ))}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(${toward}, ${color}, transparent)`,
        }}
      />
    </div>
  );
}
