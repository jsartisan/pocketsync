import { useRouter } from '@tanstack/react-router';
import { PropsWithChildren, useCallback } from 'react';
import { RouterProvider } from 'react-aria-components';

const isExternalHref = (path: string) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path);

/** Lets react-aria `href`s (links, list rows, menu items) navigate through TanStack Router. */
export function AriaRouterProvider({ children }: PropsWithChildren) {
  const router = useRouter();
  const navigate = useCallback((path: string) => void router.navigate({ to: path }), [router]);
  const useHref = useCallback(
    (path: string) =>
      isExternalHref(path)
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
