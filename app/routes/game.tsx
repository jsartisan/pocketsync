import { createRoute } from '@tanstack/react-router';

import { tagRoute } from './tag';
import { systemRoute } from './system';
import { libraryRoute } from './library';
import { collectionRoute } from './collection';
import { GamePage } from '@/pages/game/ui/GamePage';

// A game opens on top of the list it was picked from, so Back returns to that list as it was:
// same search, filters and scroll position.
export const libraryGameRoute = createRoute({
  getParentRoute: () => libraryRoute,
  path: 'games/$romId',
  component: function LibraryGameRouteComponent() {
    return <GamePage romId={libraryGameRoute.useParams().romId} />;
  },
});

export const systemGameRoute = createRoute({
  getParentRoute: () => systemRoute,
  path: 'games/$romId',
  component: function SystemGameRouteComponent() {
    return <GamePage romId={systemGameRoute.useParams().romId} />;
  },
});

export const tagGameRoute = createRoute({
  getParentRoute: () => tagRoute,
  path: 'games/$romId',
  component: function TagGameRouteComponent() {
    return <GamePage romId={tagGameRoute.useParams().romId} />;
  },
});

export const collectionGameRoute = createRoute({
  getParentRoute: () => collectionRoute,
  path: 'games/$romId',
  component: function CollectionGameRouteComponent() {
    return <GamePage romId={collectionGameRoute.useParams().romId} />;
  },
});
