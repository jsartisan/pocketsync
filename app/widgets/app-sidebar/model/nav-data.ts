import { useRomStatsQuery } from '@/entities/rom/hooks/useRomStatsQuery';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';

import { orderSystems } from '@/shared/lib/order-systems';

/** What the sidebar lists: counts, devices, systems in the user's order, tags and saved collections. */
export function useNavData() {
  const { stats } = useRomStatsQuery();
  const { data: devices = [] } = useDevicesQuery();
  const { data: settings } = useAppSettingsQuery();

  const systems = orderSystems(stats.systemCounts, settings?.systemOrder);
  const tags = Object.values(stats.tagStats)
    .map(({ tag }) => tag)
    .sort((a, b) => a.localeCompare(b));

  const collections = settings?.smartCollections ?? [];

  return { totalRoms: stats.totalRoms, devices, systems, tags, collections };
}
