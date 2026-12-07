import { createRoute } from '@tanstack/react-router';

import { rootRoute } from './root';
import { shelfParams } from './shelf';
import { TagPage } from '@/pages/tag/ui/TagPage';

export const tagRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$shelf/tags/$tag',
  params: shelfParams<{ shelf: string; tag: string }>(),
  component: function TagRouteComponent() {
    const { shelf, tag } = tagRoute.useParams();
    return <TagPage key={shelf + tag} shelf={shelf} tag={tag} />;
  },
});
