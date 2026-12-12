import { createHashHistory, createRouter } from '@tanstack/react-router';
import { nativeViewTransition } from '@pocketsync/native-feel/transitions';

import { importRoute } from './routes/import';
import { shelfRoute } from './routes/shelf';
import { tagRoute } from './routes/tag';
import { systemRoute } from './routes/system';
import { collectionRoute } from './routes/collection';
import { deviceRoute } from './routes/device';
import { devicesRoute } from './routes/devices';
import { appsRoute } from './routes/apps';
import { setupRoute } from './routes/setup';
import { addDeviceRoute } from './routes/add-device';
import { indexRoute, rootRoute } from './routes/root';
import { collectionGameRoute, shelfGameRoute, systemGameRoute, tagGameRoute } from './routes/game';

const routeTree = rootRoute.addChildren([
  indexRoute,
  shelfRoute.addChildren([shelfGameRoute]),
  importRoute,
  addDeviceRoute,
  devicesRoute,
  appsRoute,
  setupRoute,
  tagRoute.addChildren([tagGameRoute]),
  deviceRoute,
  systemRoute.addChildren([systemGameRoute]),
  collectionRoute.addChildren([collectionGameRoute]),
]);

// The renderer loads from a file:// URL when packaged, so routes live in the hash.
export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  defaultViewTransition: nativeViewTransition,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
