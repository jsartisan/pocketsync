import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { SaveSide } from '@/types/saves';
import { queryKeys } from '@/shared/model/query-keys';

/** What a save sync would copy each way, and the saves changed on both sides. */
export const useDeviceSavesQuery = (deviceId: string, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.devices.saves(deviceId),
    queryFn: () => window.saves.preview(deviceId),
    enabled,
    staleTime: 0,
  });

export function useSyncSavesMutation(deviceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => window.saves.sync(deviceId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.devices.saves(deviceId) }),
    meta: { errorMessage: 'Couldn’t sync saves.' },
  });
}

export function useResolveSaveConflictMutation(deviceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, keep }: { key: string; keep: SaveSide }) =>
      window.saves.resolve(deviceId, key, keep),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.devices.saves(deviceId) }),
    meta: { errorMessage: 'Couldn’t keep that copy of the save.' },
  });
}
