import { useSnapshot } from 'valtio';

import { thisDeviceName } from '@/shared/lib/this-device';
import { useSetupStatusQuery } from '@/entities/emulator/hooks/useSetupStatusQuery';

import { GamesStep } from './GamesStep';
import { InstallStep } from './InstallStep';
import { SystemsStep } from './SystemsStep';
import { AcceptButtonStep } from './AcceptButtonStep';
import { runSetup } from '../lib/run-setup';
import { defaultPicks, type SetupSystem } from '../model/setup-plan';
import type { ReadySystem } from '../model/device-systems';
import { backToHome, setupStore } from '../model/setup-store';

export type DeviceSetupWizardProps = {
  systems: SetupSystem[];
  ready: ReadySystem[];
  more: SetupSystem[];
  installedIds: ReadonlySet<string>;
};

/**
 * Sets up this device in a few screens: systems, the confirm button, games, then the install. A
 * device with nothing set up starts here; one with systems set up comes here from its home screen.
 */
export function DeviceSetupWizard({ systems, ready, more, installedIds }: DeviceSetupWizardProps) {
  const state = useSnapshot(setupStore);
  const status = useSetupStatusQuery();
  const deviceName = thisDeviceName();

  const picked = state.picked ?? defaultPicks(more);
  const pickedSystems = systems.filter((system) => picked.includes(system.system));
  const accept = state.acceptButton ?? status.data?.acceptButton ?? 'south';
  const hasHome = ready.length > 0;

  const handleStart = () => {
    setupStore.step = 'install';
    void runSetup({
      systems: pickedSystems,
      games: setupStore.games,
      acceptButton: accept,
      installedIds,
    });
  };
  const handleGamesBack = () => {
    if (setupStore.fromHome) backToHome();
    else setupStore.step = 'buttons';
  };

  switch (state.step) {
    case 'home':
    case 'systems':
      return (
        <SystemsStep
          deviceName={deviceName}
          systems={systems}
          picked={picked}
          onBack={hasHome ? backToHome : undefined}
        />
      );
    case 'buttons':
      return <AcceptButtonStep accept={accept} />;
    case 'games':
      return (
        <GamesStep
          deviceName={deviceName}
          systems={pickedSystems}
          choice={state.games}
          freeBytes={status.data?.freeBytes ?? null}
          onBack={handleGamesBack}
          onStart={handleStart}
        />
      );
    case 'install':
      return <InstallStep deviceName={deviceName} runs={state.runs} running={state.running} />;
  }
}
