import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { DevicePage } from '@/pages/device/ui/DevicePage';

export const deviceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/devices/$deviceId',
  component: function DeviceRouteComponent() {
    const { deviceId } = deviceRoute.useParams();
    return <DevicePage key={deviceId} deviceId={deviceId} />;
  },
});
