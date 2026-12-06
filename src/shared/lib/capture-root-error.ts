import * as Sentry from '@sentry/react';
import type { ErrorInfo } from 'react';

export function captureRootError(error: Error, info: ErrorInfo) {
  console.error('React error:', error, info.componentStack);
  Sentry.captureException(error, {
    contexts: { react: { componentStack: info.componentStack ?? '' } },
  });
}
