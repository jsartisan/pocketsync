import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { DevicesPage } from '@/pages/devices/ui/DevicesPage';

export const devicesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/devices',
  component: DevicesPage,
});
