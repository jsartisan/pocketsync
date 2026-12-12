import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'ui/components/Toast';

import { queryKeys } from '@/shared/model/query-keys';
import type { AddSystemFilesResult } from '@/types/emulator';

function describe(result: AddSystemFilesResult) {
  const added = result.added.length;
  const skipped = result.unrecognised.length;
  if (skipped === 0) {
    toast.success(added === 1 ? 'Added 1 file.' : `Added ${added} files.`);
    return;
  }
  const description = `Not recognised: ${result.unrecognised.join(', ')}`;
  if (added === 0) {
    toast.error("Pokketsync didn't recognise these files.", { description });
    return;
  }
  toast.warning(added === 1 ? 'Added 1 file.' : `Added ${added} files.`, { description });
}

/** Asks for BIOS, key or firmware files and copies them into the library's bios folder. */
export function useAddSystemFilesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const result = await window.emulator.addSystemFiles();
      if (!result.success) throw new Error(result.userMessage ?? result.error);
      return result.data;
    },
    onSuccess: (result) => {
      if (result) describe(result);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.roms.systemFiles() }),
    meta: { errorMessage: "Couldn't add the files." },
  });
}
