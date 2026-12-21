import { useParams } from '@tanstack/react-router';

import type { Shelf } from '../model/shelf';

/** The shelf the current screen shows, or the whole library on screens outside both lists. */
export function useCurrentShelf(): Shelf {
  const params: { shelf?: Shelf } = useParams({ strict: false });
  return params.shelf ?? 'library';
}
