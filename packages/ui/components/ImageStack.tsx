import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

import { cn } from '../lib/utils';
import { MediaImage } from './MediaImage';

const MotionMediaImage = motion.create(MediaImage);

export interface ImageStackItem {
  key: string;
  src: string;
}

export interface CardPose {
  x: number;
  rotate: number;
  scale: number;
}

const EASING: [number, number, number, number] = [0.165, 0.84, 0.44, 1];
const DURATION_S = 0.22;

const STACKED: CardPose = { x: 0, rotate: 0, scale: 1 };

interface ImageStackProps {
  /** Front to back — the first item sits on top of the pile. */
  images: ImageStackItem[];
  /** Cards actually drawn. Beyond this the pile stops reading as a pile and
   *  starts reading as clutter; the true count belongs in adjacent text. */
  maxCards?: number;
  /** Degrees between fan steps. */
  spread?: number;
  /** Pixels each fan step slides outward. */
  offset?: number;
  /** Describes the pile for screen readers — the cards themselves are
   *  decorative. */
  label: string;
  className?: string;
}

export function cardPose(
  depth: number,
  spread: number,
  offset: number,
): CardPose {
  if (depth === 0) return STACKED;
  const direction = depth % 2 === 1 ? 1 : -1;
  const step = Math.ceil(depth / 2);
  return {
    x: direction * offset * step,
    rotate: direction * spread * step,
    scale: 1 - step * 0.06,
  };
}

export function ImageStack({
  className,
  images,
  label,
  maxCards = 3,
  offset = 5,
  spread = 10,
}: ImageStackProps) {
  const shouldReduceMotion = useReducedMotion();
  const cards = images.slice(0, maxCards).reverse();
  const transition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: DURATION_S, ease: EASING };

  return (
    <div
      role="img"
      aria-label={label}
      className={cn('relative size-10 shrink-0', className)}
    >
      <AnimatePresence initial={false}>
        {cards.map((image, index) => (
          <MotionMediaImage
            key={image.key}
            src={image.src}
            alt=""
            aria-hidden
            className="squircle absolute inset-0 size-full rounded-md object-cover shadow-sm"
            initial={{ ...STACKED, opacity: 0 }}
            animate={{
              ...cardPose(cards.length - 1 - index, spread, offset),
              opacity: 1,
            }}
            exit={{ ...STACKED, opacity: 0 }}
            transition={transition}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
