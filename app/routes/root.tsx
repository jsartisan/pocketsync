import { Toaster } from 'ui/components/Toast';
import { ErrorBoundary } from 'ui/components/ErrorBoundary';
import { QueryClientProvider } from '@tanstack/react-query';
import { createRootRoute, createRoute, redirect } from '@tanstack/react-router';

import { queryClient } from '@/shared/lib/query-client';
import { AppShell } from '@/app/layouts/ui/AppShell';
import { canSetUpThisDevice } from '@/features/device-setup/lib/can-set-up';
import { captureRootError } from '@/shared/lib/capture-root-error';
import { AriaRouterProvider } from '@/shared/ui/AriaRouterProvider';
import { RootErrorFallback } from '@/shared/ui/RootErrorFallback';

export const rootRoute = createRootRoute({
  component: RootComponent,
});

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    if (canSetUpThisDevice()) throw redirect({ to: '/setup' });
    throw redirect({ to: '/$shelf', params: { shelf: 'library' } });
  },
});

function RootComponent() {
  return (
    <ErrorBoundary onError={captureRootError} fallback={RootErrorFallback}>
      <AriaRouterProvider>
        <QueryClientProvider client={queryClient}>
          <AppShell />
        </QueryClientProvider>
      </AriaRouterProvider>
      <Toaster />
    </ErrorBoundary>
  );
}
