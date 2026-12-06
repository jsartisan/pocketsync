import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { FavoritesPage } from '@/pages/favorites/ui/FavoritesPage';

export const favoritesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/favorites',
  component: FavoritesPage,
});
