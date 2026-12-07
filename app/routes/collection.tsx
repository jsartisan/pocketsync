import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { shelfParams } from './shelf';
import { CollectionPage } from '@/pages/collection/ui/CollectionPage';

export const collectionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$shelf/collections/$collectionId',
  params: shelfParams<{ shelf: string; collectionId: string }>(),
  component: function CollectionRouteComponent() {
    const { shelf, collectionId } = collectionRoute.useParams();
    return <CollectionPage key={shelf + collectionId} shelf={shelf} collectionId={collectionId} />;
  },
});
