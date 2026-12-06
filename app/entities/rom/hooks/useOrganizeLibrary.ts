import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/shared/model/query-keys';

export function useLastOrganizeQuery() {
  return useQuery({ queryKey: queryKeys.organize.last(), queryFn: () => window.organize.last() });
}

/** Why the library folder at `libraryPath` can't be organized here, or null when it can. */
export function useOrganizeUnavailableQuery(libraryPath: string) {
  return useQuery({
    queryKey: queryKeys.organize.unavailableReason(libraryPath),
    queryFn: () => window.organize.unavailableReason(),
    enabled: libraryPath !== '',
  });
}

export function usePlanOrganizeMutation() {
  return useMutation({ mutationFn: (rename: boolean) => window.organize.plan(rename) });
}

function useInvalidateAfterMoves() {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.roms.all });
    await queryClient.invalidateQueries({ queryKey: queryKeys.media.covers() });
    await queryClient.invalidateQueries({ queryKey: queryKeys.organize.last() });
  };
}

export function useApplyOrganizeMutation() {
  const invalidate = useInvalidateAfterMoves();
  return useMutation({
    mutationFn: (planId: string) => window.organize.apply(planId),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to organize the library.' },
  });
}

export function useUndoOrganizeMutation() {
  const invalidate = useInvalidateAfterMoves();
  return useMutation({
    mutationFn: () => window.organize.undo(),
    onSettled: invalidate,
    meta: { errorMessage: 'Failed to undo the last organize.' },
  });
}
