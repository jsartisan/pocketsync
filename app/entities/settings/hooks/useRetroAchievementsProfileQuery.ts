import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

/** Refetches on every mount, so opening a screen that shows it rechecks the saved credentials. */
export const useRetroAchievementsProfileQuery = () =>
  useQuery({
    queryKey: queryKeys.settings.raProfile(),
    queryFn: async () => (await window.ra.getUserProfile()) ?? null,
    refetchOnMount: 'always',
  });
