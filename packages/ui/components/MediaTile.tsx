import { tv } from 'tailwind-variants';
import {
  IconAlertTriangle,
  IconCheck,
  IconPlus,
  IconRefresh,
  IconX,
} from '@tabler/icons-react';
import {
  createContext,
  useContext,
  useMemo,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

import { Icon } from './Icon';
import { cn } from '../lib/utils';
import { Button, type ButtonProps } from './Button';
import { MediaImage, useDeferredImageSrc } from './MediaImage';

export type MediaTileSize = 'sm' | 'md';

interface MediaTileContextValue {
  size: MediaTileSize;
  selected: boolean | undefined;
}

const MediaTileContext = createContext<MediaTileContextValue | null>(null);

/** The size of the enclosing `MediaTile`, or null outside one. */
export function useMediaTileSize(): MediaTileSize | null {
  return useContext(MediaTileContext)?.size ?? null;
}

function useMediaTileContext(component: string): MediaTileContextValue {
  const ctx = useContext(MediaTileContext);
  if (!ctx) {
    throw new Error(`${component} must be rendered inside <MediaTile>`);
  }
  return ctx;
}

const indicatorOffset = tv({
  variants: {
    size: { sm: 'top-1 right-1', md: 'top-2 right-2' },
  },
  defaultVariants: { size: 'md' },
});

const selectBadge = tv({
  base: 'pointer-events-none absolute backdrop-blur-sm grid place-content-center rounded-full transition-[opacity,transform] duration-200 motion-reduce:transition-opacity',
  variants: {
    size: {
      sm: 'top-1 right-1 size-4',
      md: 'top-2 right-2 size-5',
    },
    state: {
      check:
        'border border-white/70 bg-black/30 opacity-0 group-hover:scale-100 group-hover:opacity-100',
      add: 'bg-black/50 text-white opacity-0 group-hover:scale-100 group-hover:opacity-100',
      selected:
        'bg-success border-overlay text-success-foreground scale-100 opacity-100 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:ease-out',
    },
  },
  defaultVariants: { size: 'md', state: 'check' },
});

const badgeIconSize = tv({
  variants: {
    size: { sm: 'size-3', md: 'size-3.5' },
  },
  defaultVariants: { size: 'md' },
});

const REMOVE_BUTTON_SIZE: Record<
  MediaTileSize,
  NonNullable<ButtonProps['size']>
> = {
  sm: 'icon-xxs',
  md: 'icon-sm',
};

/** Modifier state at the moment a tile was activated. Lets a gallery layer
 *  multi-select onto the tile's primary action without owning the event. */
export interface MediaTileSelectModifiers {
  /** cmd on macOS, ctrl elsewhere — the additive-select accelerator. */
  toggle: boolean;
  /** shift — range select. */
  range: boolean;
}

interface MediaTileProps {
  /**
   * Scales the built-in indicators (check badge, remove button) to suit the
   * tile's rendered size. Default `md` for masonry/full-grid usage; `sm` for
   * 3+ column grids, sidebars, and any tile rendered under ~120px wide.
   */
  size?: MediaTileSize;
  /** When set, the tile becomes a button with onClick + Enter/Space activation.
   *  Receives the activating modifiers; callers that don't multi-select can
   *  ignore the argument. */
  onSelect?: (modifiers: MediaTileSelectModifiers) => void;
  /** ARIA label applied when `onSelect` is set. */
  selectLabel?: string;
  /** ARIA label applied to the root regardless of interactivity (e.g. describing
   *  a pending/loading slot). When `onSelect` is set, `selectLabel` wins. */
  'aria-label'?: string;
  /**
   * When defined, the tile is selectable and `<MediaTileSelectBadge>` reads
   * this value to render its hover/selected indicator. Also sets aria-pressed.
   */
  selected?: boolean;
  className?: string;
  children: ReactNode;
}

export function MediaTile({
  'aria-label': ariaLabel,
  children,
  className,
  onSelect,
  selectLabel,
  selected,
  size = 'md',
}: MediaTileProps) {
  const isButton = !!onSelect;
  const value = useMemo<MediaTileContextValue>(
    () => ({ size, selected }),
    [size, selected],
  );

  const handleClick = isButton
    ? (e: MouseEvent) => {
        if (isInteractiveDescendant(e)) return;
        onSelect?.(readModifiers(e));
      }
    : undefined;

  const handleKeyDown = isButton
    ? (e: KeyboardEvent) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (isInteractiveDescendant(e)) return;
        e.preventDefault();
        onSelect?.(readModifiers(e));
      }
    : undefined;

  return (
    <MediaTileContext.Provider value={value}>
      <div
        role={isButton ? 'button' : undefined}
        tabIndex={isButton ? 0 : undefined}
        aria-label={isButton ? selectLabel : ariaLabel}
        aria-pressed={isButton ? selected : undefined}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          'group squircle relative w-full overflow-hidden rounded-lg outline-none',
          isButton &&
            'focus-visible:ring-ring/30 cursor-pointer focus-visible:ring-[3px]',
          className,
        )}
      >
        {children}
      </div>
    </MediaTileContext.Provider>
  );
}

function readModifiers(
  e: MouseEvent | KeyboardEvent,
): MediaTileSelectModifiers {
  return { toggle: e.metaKey || e.ctrlKey, range: e.shiftKey };
}

function isInteractiveDescendant(e: SyntheticEvent): boolean {
  const target = e.target as HTMLElement | null;
  if (!target) return false;
  const interactive = target.closest(
    'button, a, [role="button"], input, select, textarea',
  );
  return !!interactive && interactive !== e.currentTarget;
}

interface MediaTileImageProps {
  src?: string;
  /** Alt text for the default `<img>`. Ignored when `children` is supplied
   *  (children own their own alt). */
  alt?: string;
  loading?: 'lazy' | 'eager';
  className?: string;
  /** Blur + slight scale-up. Pass `true` whenever a Status/Error overlay is mounted on top. */
  dimmed?: boolean;
  /** Custom image element (e.g. a lightbox trigger). When set, replaces the default `<img>`. */
  children?: ReactNode;
}

export function MediaTileImage({
  alt = '',
  children,
  className,
  dimmed,
  loading,
  src,
}: MediaTileImageProps) {
  useMediaTileContext('MediaTileImage');

  // Children own their own wrapper (e.g. a lightbox thumb), so skip the
  // dimmable transition shell.
  if (children) return <>{children}</>;

  return (
    <div
      className={cn(
        'rounded-inherit h-full w-full transition-[filter,transform] duration-300 ease-out',
        dimmed ? 'scale-[1.03] blur-md' : 'blur-0 scale-100',
      )}
    >
      <MediaTileDefaultImage
        src={src}
        alt={alt}
        loading={loading}
        className={className}
      />
    </div>
  );
}

interface MediaTileDefaultImageProps {
  src?: string;
  alt: string;
  loading?: 'lazy' | 'eager';
  className?: string;
}

function MediaTileDefaultImage({
  alt,
  className,
  loading,
  src,
}: MediaTileDefaultImageProps) {
  const displayedSrc = useDeferredImageSrc(src);
  return (
    <MediaImage
      src={displayedSrc}
      alt={alt}
      loading={loading}
      className={cn('h-auto w-full', className)}
    />
  );
}

interface MediaTileStatusProps {
  label: string;
}

export function MediaTileStatus({ label }: MediaTileStatusProps) {
  useMediaTileContext('MediaTileStatus');
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] bg-black/30 text-white">
      <span className="text-xs">{label}</span>
    </div>
  );
}

interface MediaTileErrorProps {
  label: string;
  onRetry?: () => void;
  retryLabel?: string;
  isRetrying?: boolean;
  /** Override the retry Button props (variant, size, className…). */
  retryButtonProps?: Omit<ButtonProps, 'onPress' | 'isDisabled' | 'children'>;
}

export function MediaTileError({
  isRetrying,
  label,
  onRetry,
  retryButtonProps,
  retryLabel = 'Retry',
}: MediaTileErrorProps) {
  useMediaTileContext('MediaTileError');
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-[inherit] bg-black/45 text-white">
      <Icon icon={IconAlertTriangle} size="sm" className="text-destructive" />
      <span className="line-clamp-3 px-3 text-center text-xs">{label}</span>
      {onRetry && (
        <Button
          variant="secondary"
          size="xs"
          {...retryButtonProps}
          onPress={onRetry}
          isDisabled={isRetrying}
          className={cn('mt-1', retryButtonProps?.className)}
        >
          <Icon icon={IconRefresh} size="xs" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

interface MediaTileSelectBadgeProps {
  /** `'check'` (default): empty ring on hover, filled check when selected.
   *  `'add'`: shows a `+` icon (filtered-out-of-view selection flows). */
  variant?: 'check' | 'add';
}

export function MediaTileSelectBadge({
  variant = 'check',
}: MediaTileSelectBadgeProps) {
  const { selected, size } = useMediaTileContext('MediaTileSelectBadge');
  const state = selected ? 'selected' : variant;
  const iconSize = badgeIconSize({ size });
  return (
    <div aria-hidden className={selectBadge({ size, state })}>
      {state === 'selected' && <IconCheck className={iconSize} />}
      {state === 'add' && <IconPlus className={iconSize} />}
    </div>
  );
}

interface MediaTileRemoveProps extends Omit<ButtonProps, 'children'> {
  label?: string;
  isPending?: boolean;
  /** Custom button content. Defaults to an X icon sized to the tile. */
  children?: ReactNode;
}

export function MediaTileRemove({
  children,
  className,
  isPending,
  label,
  size: sizeProp,
  variant,
  ...rest
}: MediaTileRemoveProps) {
  const { size } = useMediaTileContext('MediaTileRemove');
  const offset = indicatorOffset({ size });
  const iconSize = badgeIconSize({ size });
  return (
    <Button
      variant={variant ?? 'secondary'}
      size={sizeProp ?? REMOVE_BUTTON_SIZE[size]}
      aria-label={label ?? 'Remove'}
      isDisabled={isPending}
      {...rest}
      className={cn(
        'absolute z-10 opacity-0 transition-opacity group-hover:opacity-80',
        offset,
        className,
      )}
    >
      {children ?? <IconX className={iconSize} />}
    </Button>
  );
}

type MediaTileBadgePosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

const badgePosition = tv({
  variants: {
    size: {
      sm: '',
      md: '',
    },
    position: {
      'top-left': '',
      'top-right': '',
      'bottom-left': '',
      'bottom-right': '',
    },
  },
  compoundVariants: [
    { size: 'sm', position: 'top-left', class: 'top-1 left-1' },
    { size: 'sm', position: 'top-right', class: 'top-1 right-1' },
    { size: 'sm', position: 'bottom-left', class: 'bottom-1 left-1' },
    { size: 'sm', position: 'bottom-right', class: 'bottom-1 right-1' },
    { size: 'md', position: 'top-left', class: 'top-2 left-2' },
    { size: 'md', position: 'top-right', class: 'top-2 right-2' },
    { size: 'md', position: 'bottom-left', class: 'bottom-2 left-2' },
    { size: 'md', position: 'bottom-right', class: 'bottom-2 right-2' },
  ],
  defaultVariants: { size: 'md', position: 'bottom-right' },
});

interface MediaTileBadgeProps {
  position?: MediaTileBadgePosition;
  className?: string;
  children: ReactNode;
}

/**
 * Pure positioning slot — absolutely places its children inside the tile
 * corners. Pointer-events pass through so the underlying lightbox/link
 * still receives clicks. Visual styling (bg, padding, icon) is the
 * consumer's call — pass a `<Badge>`, a count chip, or anything else.
 */
export function MediaTileBadge({
  children,
  className,
  position = 'bottom-right',
}: MediaTileBadgeProps) {
  const { size } = useMediaTileContext('MediaTileBadge');
  return (
    <div
      className={cn(
        'pointer-events-none absolute z-10 leading-none [&>*]:pointer-events-auto',
        badgePosition({ size, position }),
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Top-right hover-revealed slot for custom action buttons (e.g. "Set cover",
 * "Retry", "Delete"). Mutually exclusive with `<MediaTileRemove>`.
 */
export function MediaTileHoverActions({ children }: { children: ReactNode }) {
  const { size } = useMediaTileContext('MediaTileHoverActions');
  const offset = indicatorOffset({ size });
  return (
    <div
      className={cn(
        'pointer-events-none absolute z-10 flex gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100',
        '[&>*]:pointer-events-auto',
        offset,
      )}
    >
      {children}
    </div>
  );
}
