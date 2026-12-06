import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { TagPage } from '@/pages/tag/ui/TagPage';

export const tagRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/tags/$tag',
  component: function TagRouteComponent() {
    const { tag } = tagRoute.useParams();
    return <TagPage key={tag} tag={tag} />;
  },
});
