import { useRomsQuery } from './useRomsQuery';
import { useInstalledRomsQuery } from './useInstalledRomsQuery';
import { romsOnShelf, type Shelf } from '../model/shelf';

const NO_IDS: ReadonlySet<string> = new Set();

/** The games on one shelf, and the IDs of the games installed on this device. */
export function useShelfRoms(shelf: Shelf) {
  const roms = useRomsQuery();
  const installed = useInstalledRomsQuery();
  const installedIds = installed.data ?? NO_IDS;
  return {
    roms: romsOnShelf(roms.data ?? [], shelf, installedIds),
    installedIds,
    isPending: roms.isPending || installed.isPending,
  };
}
