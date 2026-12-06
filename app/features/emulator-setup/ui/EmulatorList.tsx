import { IconDeviceGamepad2, IconDownload, IconInfoCircle, IconRefresh } from '@tabler/icons-react';
import { Alert, AlertDescription, AlertIcon } from 'ui/components/Alert';
import { Button } from 'ui/components/Button';
import { Card, CardContent, CardHeader, CardTitle } from 'ui/components/Card';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from 'ui/components/Empty';
import { Icon } from 'ui/components/Icon';
import { Skeleton } from 'ui/components/Skeleton';

import type { EmulatorStatus } from '@/types/emulator';
import { getSystemDisplayName } from '@/utils/systems';
import { useEmulatorsQuery } from '@/entities/emulator/hooks/useEmulatorsQuery';
import { useInstallEmulatorsMutation } from '@/entities/emulator/hooks/useInstallEmulatorsMutation';

import { EmulatorRow } from './EmulatorRow';

/**
 * Every emulator the library needs on this device, with installs and updates one at a time or all
 * at once.
 */
export function EmulatorList() {
  const { data: overview, isPending } = useEmulatorsQuery();
  const installEmulators = useInstallEmulatorsMutation();

  if (isPending) return <Skeleton className="h-40 w-full max-w-2xl" />;
  if (!overview) return null;

  const missing = overview.emulators.filter((emulator) => emulator.state === 'missing');
  const outdated = overview.emulators.filter((emulator) => emulator.state === 'update-available');
  const installingIds = new Set((installEmulators.variables ?? []).map((emulator) => emulator.id));
  const busy = installEmulators.isPending;

  const handleInstall = (emulator: EmulatorStatus) => installEmulators.mutate([emulator]);
  const handleInstallAll = () => installEmulators.mutate(missing);
  const handleUpdateAll = () => installEmulators.mutate(outdated);

  if (overview.emulators.length === 0 && overview.systemsWithoutEmulator.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon icon={IconDeviceGamepad2} />
          </EmptyMedia>
          <EmptyTitle>No games yet</EmptyTitle>
          <EmptyDescription>
            Import games and the emulators they need show up here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>On this device</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-border flex flex-col divide-y">
            {overview.emulators.map((emulator) => (
              <EmulatorRow
                key={emulator.id}
                emulator={emulator}
                installing={busy && installingIds.has(emulator.id)}
                disabled={busy}
                onInstall={handleInstall}
              />
            ))}
          </ul>
          {missing.length > 0 || outdated.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {missing.length > 0 ? (
                <Button
                  className="grow"
                  isPending={busy}
                  isDisabled={busy}
                  onPress={handleInstallAll}
                >
                  <Icon icon={IconDownload} size="xs" />
                  Install all missing ({missing.length})
                </Button>
              ) : null}
              {outdated.length > 0 ? (
                <Button
                  className="grow"
                  variant={missing.length > 0 ? 'outline' : 'default'}
                  isPending={busy}
                  isDisabled={busy}
                  onPress={handleUpdateAll}
                >
                  <Icon icon={IconRefresh} size="xs" />
                  Update all ({outdated.length})
                </Button>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
      {overview.systemsWithoutEmulator.length > 0 ? (
        <Alert variant="neutral" appearance="tinted">
          <AlertIcon icon={IconInfoCircle} />
          <AlertDescription>
            No emulator yet for{' '}
            {overview.systemsWithoutEmulator.map(getSystemDisplayName).join(', ')}.
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
