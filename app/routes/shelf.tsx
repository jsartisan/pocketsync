import { createRoute, notFound } from '@tanstack/react-router';

import { rootRoute } from './root';
import { isShelf, type Shelf } from '@/entities/rom/model/shelf';
import { LibraryPage } from '@/pages/library/ui/LibraryPage';

/** Parses the `$shelf` segment that every game list's path starts with. */
export function shelfParams<P extends { shelf: string }>() {
  return {
    parse: (raw: P): Omit<P, 'shelf'> & { shelf: Shelf } => {
      if (!isShelf(raw.shelf)) throw notFound();
      return { ...raw, shelf: raw.shelf };
    },
    stringify: (params: Omit<P, 'shelf'> & { shelf: Shelf }) => params as P,
  };
}

export const shelfRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/$shelf',
  params: shelfParams<{ shelf: string }>(),
  component: function ShelfRouteComponent() {
    const { shelf } = shelfRoute.useParams();
    return <LibraryPage key={shelf} shelf={shelf} />;
  },
});
