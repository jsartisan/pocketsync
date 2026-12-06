import { IconCpu } from '@tabler/icons-react';
import { Alert, AlertActions, AlertDescription, AlertIcon } from 'ui/components/Alert';
import { Button } from 'ui/components/Button';
import { LinkButton } from 'ui/components/LinkButton';

import { useEmulatorsQuery } from '@/entities/emulator/hooks/useEmulatorsQuery';
import { useInstallEmulatorsMutation } from '@/entities/emulator/hooks/useInstallEmulatorsMutation';

/** After an import, offers to install the emulators the library's systems still lack here. */
export function MissingEmulatorsNotice() {
  const { data: overview } = useEmulatorsQuery();
  const installEmulators = useInstallEmulatorsMutation();
  const missing = overview?.emulators.filter((emulator) => emulator.state === 'missing') ?? [];
  if (missing.length === 0) return null;

  const systemCount = missing.reduce((count, emulator) => count + emulator.systems.length, 0);
  const names = missing.map((emulator) => emulator.name).join(', ');
  const handleInstall = () => installEmulators.mutate(missing);

  return (
    <Alert variant="info" className="mt-6 max-w-2xl">
      <AlertIcon icon={IconCpu} />
      <AlertDescription>
        {systemCount === 1 ? '1 system needs' : `${systemCount} systems need`} an emulator on this
        device: {names}. Install now?
      </AlertDescription>
      <AlertActions>
        <LinkButton to="/emulators" variant="ghost" size="sm">
          Later
        </LinkButton>
        <Button size="sm" isPending={installEmulators.isPending} onPress={handleInstall}>
          Install now
        </Button>
      </AlertActions>
    </Alert>
  );
}
