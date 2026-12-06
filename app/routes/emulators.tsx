import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { EmulatorsPage } from '@/pages/emulators/ui/EmulatorsPage';

export const emulatorsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/emulators',
  component: EmulatorsPage,
});
