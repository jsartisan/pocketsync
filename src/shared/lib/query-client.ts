import log from 'electron-log/renderer';
import { toast } from 'ui/components/Toast';
import { MutationCache, QueryClient } from '@tanstack/react-query';

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta:
      | {
          /** `false` only where the screen or every caller already reports the failure. */
          errorToast: false;
          errorMessage?: never;
        }
      | {
          errorToast?: never;
          /** Shown in place of the error's own message. */
          errorMessage?: string;
        };
  }
}

// Every query reads local data over IPC, so nothing goes stale behind the
// renderer's back. Mutations invalidate what they change.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      log.error(error);
      if (mutation.meta?.errorToast === false) return;
      toast.error(mutation.meta?.errorMessage ?? error.message);
    },
  }),
});
