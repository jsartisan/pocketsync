import { useRomStatsQuery } from '@/entities/rom/hooks/useRomStatsQuery';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';

import { orderSystems } from '@/shared/lib/order-systems';

/** What the sidebar and the mobile tab bar list: counts, devices, systems in the user's order, tags. */
export function useNavData() {
  const { stats } = useRomStatsQuery();
  const { data: devices = [] } = useDevicesQuery();
  const { data: settings } = useAppSettingsQuery();

  const systems = orderSystems(stats.systemCounts, settings?.systemOrder);
  const tags = Object.values(stats.tagStats)
    .map(({ tag }) => tag)
    .sort((a, b) => a.localeCompare(b));

  return { totalRoms: stats.totalRoms, devices, systems, tags };
}
