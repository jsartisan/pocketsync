import { useRouter } from '@tanstack/react-router';
import { PropsWithChildren, useCallback } from 'react';
import { RouterProvider } from 'react-aria-components';

const isExternalHref = (path: string) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path);

// TanStack `createLink` components (LinkButton, Link) hand react-aria an href
// the hash history already built (`/#/library`), while plain react-aria hrefs
// (`<BadgeLink href>`, list rows) are raw router paths (`/library`).
const builtHrefPath = (path: string) => path.match(/^\/?#(\/.*)$/)?.[1];

/** Lets react-aria `href`s (links, list rows, menu items) navigate through TanStack Router. */
export function AriaRouterProvider({ children }: PropsWithChildren) {
  const router = useRouter();
  const navigate = useCallback(
    (path: string) => void router.navigate({ to: builtHrefPath(path) ?? path }),
    [router]
  );
  const useHref = useCallback(
    (path: string) =>
      isExternalHref(path) || builtHrefPath(path)
        ? path
        : router.history.createHref(router.buildLocation({ to: path }).href),
    [router]
  );
  return (
    <RouterProvider navigate={navigate} useHref={useHref}>
      {children}
    </RouterProvider>
  );
}
