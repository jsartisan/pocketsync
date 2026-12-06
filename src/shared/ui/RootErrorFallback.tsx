import { FullPageError } from 'ui/components/FullPageError';

export function RootErrorFallback(error: Error, reset: () => void) {
  return <FullPageError error={error} onRetry={reset} />;
}
