import { createHashHistory, createRouter } from '@tanstack/react-router';

import { importRoute } from './routes/import';
import { libraryRoute } from './routes/library';
import { tagRoute } from './routes/tag';
import { systemRoute } from './routes/system';
import { deviceRoute } from './routes/device';
import { favoritesRoute } from './routes/favorites';
import { emulatorsRoute } from './routes/emulators';
import { addDeviceRoute } from './routes/add-device';
import { indexRoute, rootRoute } from './routes/root';

const routeTree = rootRoute.addChildren([
  indexRoute,
  libraryRoute,
  importRoute,
  addDeviceRoute,
  favoritesRoute,
  emulatorsRoute,
  tagRoute,
  deviceRoute,
  systemRoute,
]);

// The renderer loads from a file:// URL when packaged, so routes live in the hash.
export const router = createRouter({ routeTree, history: createHashHistory() });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
