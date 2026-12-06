import { queryOptions, useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

const coversQuery = queryOptions({
  queryKey: queryKeys.media.covers(),
  queryFn: () => window.media.covers(),
});

/** The cover image URL for a ROM, or null while it has none. */
export function useRomCoverUrl(romId: string) {
  const { data: version } = useQuery({ ...coversQuery, select: (covers) => covers[romId] });
  return version === undefined
    ? null
    : `pocketsync-media://cover/${encodeURIComponent(romId)}?v=${version}`;
}
