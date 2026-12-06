import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import type { SystemCode } from '@/types/system';
import { SystemPage } from '@/pages/system/ui/SystemPage';

export const systemRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/systems/$system',
  component: function SystemRouteComponent() {
    const { system } = systemRoute.useParams();
    return <SystemPage key={system} system={system as SystemCode} />;
  },
});
