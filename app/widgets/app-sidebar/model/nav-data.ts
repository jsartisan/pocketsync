import { useShelfRoms } from '@/entities/rom/hooks/useShelfRoms';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { useCurrentShelf } from '@/entities/rom/hooks/useCurrentShelf';
import { shelfIndex } from '@/entities/rom/model/shelf';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';

import { orderSystems } from '@/shared/lib/order-systems';

/**
 * What the sidebar lists: the library and this device with their game counts, devices, and the systems, tags and
 * saved collections of the shelf on screen, systems in the user's order.
 */
export function useNavData() {
  const shelf = useCurrentShelf();
  const library = useShelfRoms('library');
  const device = useShelfRoms('device');
  const { data: devices = [] } = useDevicesQuery();
  const { data: settings } = useAppSettingsQuery();

  const { systemCounts, tags } = shelfIndex(shelf === 'library' ? library.roms : device.roms);
  const systems = orderSystems(systemCounts, settings?.systemOrder);
  const collections = settings?.smartCollections ?? [];

  return {
    shelf,
    counts: { library: library.roms.length, device: device.roms.length },
    devices,
    systems,
    tags,
    collections,
  };
}
