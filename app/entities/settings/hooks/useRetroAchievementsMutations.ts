import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';
import type { RetroAchievementsConfig } from '@/types/settings';

function useInvalidateRetroAchievements() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.settings.retroAchievements() });
}

export function useSetRetroAchievementsConfigMutation() {
  const invalidate = useInvalidateRetroAchievements();
  return useMutation({
    mutationFn: (config: RetroAchievementsConfig) => window.ra.setConfig(config),
    onSettled: invalidate,
    meta: {
      errorMessage:
        'Failed to save RetroAchievements configuration. Please check your credentials.',
    },
  });
}

export function useRemoveRetroAchievementsConfigMutation() {
  const invalidate = useInvalidateRetroAchievements();
  return useMutation({
    mutationFn: () => window.ra.removeConfig(),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to remove RetroAchievements configuration.' },
  });
}
