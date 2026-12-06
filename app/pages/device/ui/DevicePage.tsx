import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { DeviceSync } from '@/features/device-sync/ui/DeviceSync';
import { DeviceSavesCard } from '@/features/device-saves/ui/DeviceSavesCard';
import { DeckSetupCard } from '@/features/deck-setup/ui/DeckSetupCard';
import { SteamShortcutsCard } from '@/features/deck-setup/ui/SteamShortcutsCard';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { DeviceStatusCard } from '@/features/device-status/ui/DeviceStatusCard';
import { useDeviceMountQuery } from '@/entities/device/hooks/useDeviceMountQuery';
import { useDeviceProfilesQuery } from '@/entities/device/hooks/useDeviceProfilesQuery';
import { isSyncActive, useDeviceSyncRun } from '@/features/device-sync/model/sync-store';

export type DevicePageProps = { deviceId: string };

export function DevicePage({ deviceId }: DevicePageProps) {
  const { data: devices } = useDevicesQuery();
  const { data: profiles } = useDeviceProfilesQuery();
  const { data: mountStatus } = useDeviceMountQuery(deviceId);
  const run = useDeviceSyncRun(deviceId);

  const device = devices?.find(({ id }) => id === deviceId);
  const profile = profiles?.find(({ id }) => id === device?.profileId);

  return (
    <PageLayout title={device?.name} subtitle="Sync ROM files to your device">
      <div className="flex max-w-3xl flex-col gap-4">
        <DeviceStatusCard
          deviceId={deviceId}
          device={device}
          profile={profile}
          mountStatus={mountStatus}
          isSyncing={!!run && isSyncActive(run.status.phase)}
        />
        <DeviceSync
          deviceId={deviceId}
          isDeviceConnected={!!mountStatus?.accessible}
          romBasePath={profile?.romBasePath}
        />
        {profile?.saveLocations?.length ? (
          <DeviceSavesCard deviceId={deviceId} isDeviceConnected={!!mountStatus?.accessible} />
        ) : null}
        {profile?.id === 'steamdeck' ? (
          <>
            <DeckSetupCard deviceId={deviceId} />
            <SteamShortcutsCard deviceId={deviceId} />
          </>
        ) : null}
      </div>
    </PageLayout>
  );
}
