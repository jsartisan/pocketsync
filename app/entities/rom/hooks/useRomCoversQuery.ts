import { queryOptions, useQuery } from '@tanstack/react-query';

import { coverUrl } from '@/shared/lib/media-url';
import { queryKeys } from '@/shared/model/query-keys';

const coversQuery = queryOptions({
  queryKey: queryKeys.media.covers(),
  queryFn: () => window.media.covers(),
});

/** The cover image URL for a ROM, or null while it has none. */
export function useRomCoverUrl(romId: string) {
  const { data: version } = useQuery({ ...coversQuery, select: (covers) => covers[romId] });
  return version === undefined ? null : coverUrl(romId, version);
}
