import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export const useSteamGridDbKeySourceQuery = () =>
  useQuery({
    queryKey: queryKeys.media.steamGridDbKey(),
    queryFn: () => window.media.steamGridDbKeySource(),
  });

function useInvalidateSteamGridDbKey() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.media.steamGridDbKey() });
}

export function useSetSteamGridDbKeyMutation() {
  const invalidate = useInvalidateSteamGridDbKey();
  return useMutation({
    mutationFn: (apiKey: string) => window.media.setSteamGridDbKey(apiKey),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to save the SteamGridDB API key. Check that it is complete.' },
  });
}

export function useRemoveSteamGridDbKeyMutation() {
  const invalidate = useInvalidateSteamGridDbKey();
  return useMutation({
    mutationFn: () => window.media.removeSteamGridDbKey(),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to remove the SteamGridDB API key.' },
  });
}
