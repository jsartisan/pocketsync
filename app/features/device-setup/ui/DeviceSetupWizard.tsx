import { useSnapshot } from 'valtio';
import { Skeleton } from 'ui/components/Skeleton';

import { thisDeviceName } from '@/shared/lib/this-device';
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { useEmulatorsQuery } from '@/entities/emulator/hooks/useEmulatorsQuery';
import { useInstalledRomsQuery } from '@/entities/rom/hooks/useInstalledRomsQuery';
import { useSetupStatusQuery } from '@/entities/emulator/hooks/useSetupStatusQuery';

import { GamesStep } from './GamesStep';
import { InstallStep } from './InstallStep';
import { SystemsStep } from './SystemsStep';
import { AcceptButtonStep } from './AcceptButtonStep';
import { runSetup } from '../lib/run-setup';
import { setupStore } from '../model/setup-store';
import { defaultPicks, setupSystems } from '../model/setup-plan';

const NO_IDS: ReadonlySet<string> = new Set();

/** Sets up this device in a few screens: systems, the confirm button, games, then the install. */
export function DeviceSetupWizard() {
  const state = useSnapshot(setupStore);
  const roms = useRomsQuery();
  const emulators = useEmulatorsQuery();
  const installed = useInstalledRomsQuery();
  const status = useSetupStatusQuery();
  const deviceName = thisDeviceName();

  if (!roms.data || !emulators.data) {
    return <Skeleton className="h-96 w-full rounded-xl" />;
  }
  const systems = setupSystems(roms.data, emulators.data);
  const picked = state.picked ?? defaultPicks(systems);
  const pickedSystems = systems.filter((system) => picked.includes(system.system));
  const accept = state.acceptButton ?? status.data?.acceptButton ?? 'south';

  const handleStart = () => {
    setupStore.step = 'install';
    void runSetup({
      systems: pickedSystems,
      games: setupStore.games,
      acceptButton: accept,
      installedIds: installed.data ?? NO_IDS,
    });
  };

  switch (state.step) {
    case 'systems':
      return <SystemsStep deviceName={deviceName} systems={systems} picked={picked} />;
    case 'buttons':
      return <AcceptButtonStep accept={accept} />;
    case 'games':
      return (
        <GamesStep
          deviceName={deviceName}
          systems={pickedSystems}
          choice={state.games}
          freeBytes={status.data?.freeBytes ?? null}
          onStart={handleStart}
        />
      );
    case 'install':
      return <InstallStep deviceName={deviceName} runs={state.runs} running={state.running} />;
  }
}
