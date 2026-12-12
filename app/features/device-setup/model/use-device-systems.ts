import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { useEmulatorsQuery } from '@/entities/emulator/hooks/useEmulatorsQuery';
import { useInstalledRomsQuery } from '@/entities/rom/hooks/useInstalledRomsQuery';

import { setupSystems } from './setup-plan';
import { deviceSystems } from './device-systems';

/** The library's systems with what plays each one here, split into set up and not yet. */
export function useDeviceSystems() {
  const roms = useRomsQuery();
  const emulators = useEmulatorsQuery();
  const installed = useInstalledRomsQuery();
  if (!roms.data || !emulators.data || !installed.data) return null;
  const installedIds = installed.data;
  const systems = setupSystems(roms.data, emulators.data);
  return { systems, installedIds, ...deviceSystems(systems, installedIds) };
}
