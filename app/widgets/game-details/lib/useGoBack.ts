import { useCanGoBack, useLocation, useRouter } from '@tanstack/react-router';

/** Back to the screen the game was opened from, or up to its list when opened directly. */
export function useGoBack() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const pathname = useLocation({ select: (location) => location.pathname });
  return () => {
    if (canGoBack) router.history.back();
    else router.history.replace(pathname.replace(/\/games\/[^/]+$/, ''));
  };
}
