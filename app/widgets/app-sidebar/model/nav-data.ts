import { useShelfRoms } from '@/entities/rom/hooks/useShelfRoms';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { useCurrentShelf } from '@/entities/rom/hooks/useCurrentShelf';
import { shelfIndex } from '@/entities/rom/model/shelf';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';

import { orderSystems } from '@/shared/lib/order-systems';

/**
 * What the sidebar lists: the two shelves with their counts, devices, and the systems, tags and
 * saved collections of the shelf on screen, systems in the user's order.
 */
export function useNavData() {
  const shelf = useCurrentShelf();
  const master = useShelfRoms('master');
  const library = useShelfRoms('library');
  const { data: devices = [] } = useDevicesQuery();
  const { data: settings } = useAppSettingsQuery();

  const { systemCounts, tags } = shelfIndex(shelf === 'master' ? master.roms : library.roms);
  const systems = orderSystems(systemCounts, settings?.systemOrder);
  const collections = settings?.smartCollections ?? [];

  return {
    shelf,
    counts: { library: library.roms.length, master: master.roms.length },
    devices,
    systems,
    tags,
    collections,
  };
}
