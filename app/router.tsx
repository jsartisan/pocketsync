import { createHashHistory, createRouter } from '@tanstack/react-router';

import { importRoute } from './routes/import';
import { libraryRoute } from './routes/library';
import { tagRoute } from './routes/tag';
import { systemRoute } from './routes/system';
import { collectionRoute } from './routes/collection';
import { deviceRoute } from './routes/device';
import { devicesRoute } from './routes/devices';
import { emulatorsRoute } from './routes/emulators';
import { addDeviceRoute } from './routes/add-device';
import { indexRoute, rootRoute } from './routes/root';
import {
  collectionGameRoute,
  libraryGameRoute,
  systemGameRoute,
  tagGameRoute,
} from './routes/game';

const routeTree = rootRoute.addChildren([
  indexRoute,
  libraryRoute.addChildren([libraryGameRoute]),
  importRoute,
  addDeviceRoute,
  devicesRoute,
  emulatorsRoute,
  tagRoute.addChildren([tagGameRoute]),
  deviceRoute,
  systemRoute.addChildren([systemGameRoute]),
  collectionRoute.addChildren([collectionGameRoute]),
]);

// The renderer loads from a file:// URL when packaged, so routes live in the hash.
export const router = createRouter({ routeTree, history: createHashHistory() });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
