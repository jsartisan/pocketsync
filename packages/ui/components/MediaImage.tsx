import {
  useCallback,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type Ref,
} from 'react';

import { cn } from '../lib/utils';

interface MediaImageProps extends Omit<ComponentProps<'img'>, 'ref'> {
  src?: string;
  alt: string;
  ref?: Ref<HTMLImageElement>;
  /** CSS `aspect-ratio` reserved while the image loads so the layout
   *  doesn't jump when pixels arrive. Defaults to `'1'` (square). Pass the
   *  real ratio (`'16/9'`, `'4/3'`, …) when known. Dropped after load so
   *  intrinsic dims drive sizing. */
  aspectRatio?: string;
}

export function MediaImage({
  alt,
  aspectRatio = '1',
  className,
  loading,
  onError,
  onLoad,
  ref,
  src,
  style,
  ...rest
}: MediaImageProps) {
  // `loaded` is derived from comparing the last-loaded src to the current
  // one. Using a `useEffect([src])` reset would race with the browser's
  // `load` event for cached/blob URLs: the load event fires as a microtask
  // post-commit, before passive effects run, so the effect would overwrite
  // `loaded` back to `false` and the pulse skeleton would never clear.
  const [loadedSrc, setLoadedSrc] = useState<string | undefined>(undefined);
  const loaded = !!src && loadedSrc === src;

  const setRef = useCallback(
    (node: HTMLImageElement | null) => {
      if (node?.complete && src) setLoadedSrc(src);
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref, src],
  );

  return (
    <img
      ref={setRef}
      src={src}
      alt={alt}
      loading={loading}
      decoding={loading === 'lazy' ? 'async' : undefined}
      draggable={false}
      onLoad={(e) => {
        setLoadedSrc(src);
        onLoad?.(e);
      }}
      onError={(e) => {
        setLoadedSrc(src);
        onError?.(e);
      }}
      {...rest}
      style={loaded ? style : { aspectRatio, ...style }}
      className={cn(
        'rounded-inherit border-overlay block',
        !loaded && 'bg-secondary animate-pulse',
        className,
      )}
    />
  );
}

type Decode = { done: boolean; listeners: Set<() => void> };

/** Decode probes in flight or finished, kept while some tile waits on them. */
const decodes = new Map<string, Decode>();

function subscribeToDecode(src: string, onDone: () => void) {
  let decode = decodes.get(src);
  if (!decode) {
    const entry: Decode = { done: false, listeners: new Set() };
    const finish = () => {
      if (entry.done) return;
      entry.done = true;
      for (const listener of entry.listeners) listener();
    };
    const probe = new Image();
    probe.onload = finish;
    probe.onerror = finish;
    probe.src = src;
    if (typeof probe.decode === 'function') {
      probe.decode().then(finish, finish);
    }
    decodes.set(src, entry);
    decode = entry;
  }
  const entry = decode;
  entry.listeners.add(onDone);
  return () => {
    entry.listeners.delete(onDone);
    if (entry.listeners.size === 0 && decodes.get(src) === entry) {
      decodes.delete(src);
    }
  };
}

const ignore = () => () => {};

/** Gate `<img>` src swaps on a decoded bitmap to avoid mid-fetch repaint
 *  flashes (e.g. blob → remote URL transitions). */
export function useDeferredImageSrc(
  src: string | undefined,
): string | undefined {
  const [displayed, setDisplayed] = useState(src);
  const pending = src && src !== displayed ? src : null;

  const subscribe = useCallback(
    (onDone: () => void) =>
      pending ? subscribeToDecode(pending, onDone) : ignore(),
    [pending],
  );
  const isDecoded = useSyncExternalStore(
    subscribe,
    () => (pending ? decodes.get(pending)?.done === true : false),
    () => false,
  );

  if (!src && displayed !== undefined) setDisplayed(undefined);
  else if (pending && isDecoded) setDisplayed(pending);

  return displayed;
}
