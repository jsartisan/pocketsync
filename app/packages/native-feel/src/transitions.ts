export type NavigationKind = 'push' | 'pop' | 'fade';

export type NavigationLocation = { pathname: string };

const trimSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

/**
 * How a screen change should move, read from the URL hierarchy alone, so a hardware back,
 * a back button and a link up to the parent all animate the same way. A child path pushes
 * (the new screen slides in over the old), its parent pops (the screen slides away), and a
 * sibling such as another tab fades through. `null` means the screen did not change.
 */
export function navigationKind(
  from: NavigationLocation | undefined,
  to: NavigationLocation
): NavigationKind | null {
  if (!from) return null;
  const fromPath = trimSlash(from.pathname);
  const toPath = trimSlash(to.pathname);
  if (fromPath === toPath) return null;
  if (toPath.startsWith(`${fromPath === '/' ? '' : fromPath}/`)) return 'push';
  if (fromPath.startsWith(`${toPath === '/' ? '' : toPath}/`)) return 'pop';
  return 'fade';
}

const prefersMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(pointer: coarse)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * TanStack Router's `defaultViewTransition`. It animates screen changes only on touch
 * screens with motion allowed, and leaves desktop and search-param changes alone.
 */
export const nativeViewTransition = {
  types: ({
    fromLocation,
    toLocation,
  }: {
    fromLocation?: NavigationLocation;
    toLocation: NavigationLocation;
  }): string[] | false => {
    const kind = navigationKind(fromLocation, toLocation);
    if (!kind || !prefersMotion()) return false;
    return [kind];
  },
};
