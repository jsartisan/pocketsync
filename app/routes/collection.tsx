import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { CollectionPage } from '@/pages/collection/ui/CollectionPage';

export const collectionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/collections/$collectionId',
  component: function CollectionRouteComponent() {
    const { collectionId } = collectionRoute.useParams();
    return <CollectionPage key={collectionId} collectionId={collectionId} />;
  },
});
