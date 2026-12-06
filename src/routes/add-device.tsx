import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { DeviceAddPage } from '@/pages/device-add/ui/DeviceAddPage';

export const addDeviceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/add-device',
  component: DeviceAddPage,
});
