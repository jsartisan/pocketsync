import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export const useRetroAchievementsConfigQuery = () =>
  useQuery({
    queryKey: queryKeys.settings.retroAchievements(),
    queryFn: () => window.ra.getConfig(),
  });

/** RetroAchievements features show only once a username and API key are saved. */
export const useRetroAchievementsEnabled = () => {
  const { data } = useRetroAchievementsConfigQuery();
  return Boolean(data?.username && data.apiKey);
};
