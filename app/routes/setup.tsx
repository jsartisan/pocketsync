import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { DeviceSetupPage } from '@/pages/device-setup/ui/DeviceSetupPage';

export const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/setup',
  component: DeviceSetupPage,
});
