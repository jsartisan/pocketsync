import { Icon } from 'ui/components/Icon';
import { LinkButton } from 'ui/components/LinkButton';
import { IconChevronRight, IconDeviceGamepad2 } from '@tabler/icons-react';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'ui/components/Empty';

import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { useDeviceProfilesQuery } from '@/entities/device/hooks/useDeviceProfilesQuery';

const ROW =
  'h-auto min-h-16 w-full justify-start gap-3 rounded-xl px-4 py-3 text-left font-normal whitespace-normal';

/** Every saved device, each opening its own page. */
export function DevicesPage() {
  const { data: devices = [], isPending } = useDevicesQuery();
  const { data: profiles = [] } = useDeviceProfilesQuery();

  if (!isPending && devices.length === 0) {
    return (
      <PageLayout title="Devices">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={IconDeviceGamepad2} size="lg" />
            </EmptyMedia>
            <EmptyTitle>No devices yet</EmptyTitle>
            <EmptyDescription>Devices you saved before show up here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </PageLayout>
    );
  }

  return (
    <PageLayout title="Devices">
      <div className="flex max-w-3xl flex-col gap-4">
        <ul className="flex flex-col gap-2">
          {devices.map((device) => {
            const profile = profiles.find(({ id }) => id === device.profileId);
            return (
              <li key={device.id}>
                <LinkButton
                  to="/devices/$deviceId"
                  params={{ deviceId: device.id }}
                  variant="outline"
                  className={ROW}
                >
                  <Icon icon={IconDeviceGamepad2} size="md" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{device.name}</span>
                    <span className="text-muted-foreground truncate text-sm">
                      {[profile?.name, device.deviceInfo.mount].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <Icon icon={IconChevronRight} size="sm" className="text-muted-foreground" />
                </LinkButton>
              </li>
            );
          })}
        </ul>
      </div>
    </PageLayout>
  );
}
