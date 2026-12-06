import * as Sentry from '@sentry/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';

import { installTauriBridge } from './app/tauri/install-tauri-bridge';
import { router } from './router';
import { initAppUpdates } from './shared/lib/app-update';
import { initAppearance } from './shared/lib/appearance';
import { initMediaProgress } from './shared/lib/media-progress';
import { SENTRY_DSN, SENTRY_SAMPLE_RATE } from './sentry.config';

import './app/globals.css';

if ('__TAURI_INTERNALS__' in window) installTauriBridge();

// The preload says whether the main process started Sentry (off in development
// and when the user opted out in Settings).
if (window.crashReporting?.enabled) {
  Sentry.init({
    dsn: SENTRY_DSN,
    integrations: [Sentry.tanstackRouterBrowserTracingIntegration(router)],
    tracesSampleRate: SENTRY_SAMPLE_RATE,
  });
}

initAppearance();
initAppUpdates();
initMediaProgress();

const container = document.getElementById('app');
if (!container) throw new Error('Missing #app root element');

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
