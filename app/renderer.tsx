import * as Sentry from '@sentry/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { installNativeBack } from '@pokketsync/native-feel/back';

import { installTauriBridge } from './app/tauri/install-tauri-bridge';
import { router } from './router';
import { initAppUpdates } from './shared/lib/app-update';
import { initAppearance } from './shared/lib/appearance';
import { initDriveChanges } from './shared/lib/drive-changes';
import { initMediaProgress } from './shared/lib/media-progress';
import { SENTRY_DSN, SENTRY_SAMPLE_RATE } from './sentry.config';

import './app/globals.css';

installTauriBridge();

// Rust says whether it started Sentry (off in development and when the user opted out in
// Settings).
if (window.crashReporting?.enabled) {
  Sentry.init({
    dsn: SENTRY_DSN,
    integrations: [Sentry.tanstackRouterBrowserTracingIntegration(router)],
    tracesSampleRate: SENTRY_SAMPLE_RATE,
  });
}

initAppearance();
initAppUpdates();
initDriveChanges();
initMediaProgress();
installNativeBack({ history: router.history });

const container = document.getElementById('app');
if (!container) throw new Error('Missing #app root element');

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
