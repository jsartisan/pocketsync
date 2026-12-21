import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { IconRefresh } from '@tabler/icons-react';

import { useRefreshRomsMutation } from '@/entities/rom/hooks/useRomMutations';

import { summarizeRefresh } from '../model/refresh-summary';

/** Rescans the library folder, adding new games and dropping games whose files are gone. */
export function RefreshLibraryButton() {
  const refresh = useRefreshRomsMutation();

  const handlePress = () =>
    refresh.mutate(undefined, {
      onSuccess: (result) => {
        const summary = summarizeRefresh(result);
        const show = summary.hasProblems ? toast.warning : toast.success;
        show(summary.title, { description: summary.description });
      },
    });

  return (
    <Button
      variant="outline"
      size="sm"
      aria-label="Refresh library"
      isPending={refresh.isPending}
      onPress={handlePress}
    >
      <Icon icon={IconRefresh} size="sm" />
      <span className="max-md:hidden">Refresh</span>
    </Button>
  );
}
