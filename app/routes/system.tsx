import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { shelfParams } from './shelf';
import type { SystemCode } from '@/types/system';
import { SystemPage } from '@/pages/system/ui/SystemPage';

export const systemRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$shelf/systems/$system',
  params: shelfParams<{ shelf: string; system: string }>(),
  component: function SystemRouteComponent() {
    const { shelf, system } = systemRoute.useParams();
    return <SystemPage key={shelf + system} shelf={shelf} system={system as SystemCode} />;
  },
});
