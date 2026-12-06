import { Icon } from 'ui/components/Icon';
import { LinkButton } from 'ui/components/LinkButton';
import { IconChevronRight, IconDeviceGamepad2, IconPlus } from '@tabler/icons-react';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'ui/components/Empty';

import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { useDevicesQuery } from '@/entities/device/hooks/useDevicesQuery';
import { useDeviceProfilesQuery } from '@/entities/device/hooks/useDeviceProfilesQuery';

const ROW =
  'h-auto min-h-16 w-full justify-start gap-3 rounded-xl px-4 py-3 text-left font-normal whitespace-normal';

/** Every device, each opening its own page, and the way to add another. */
export function DevicesPage() {
  const { data: devices = [], isPending } = useDevicesQuery();
  const { data: profiles = [] } = useDeviceProfilesQuery();

  const addButton = (
    <LinkButton to="/add-device" className="self-start">
      <Icon icon={IconPlus} size="sm" />
      Add device
    </LinkButton>
  );

  if (!isPending && devices.length === 0) {
    return (
      <PageLayout title="Devices">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={IconDeviceGamepad2} size="lg" />
            </EmptyMedia>
            <EmptyTitle>No devices yet</EmptyTitle>
            <EmptyDescription>
              Add an SD card, a handheld or a folder, and Pocketsync copies your games into the
              folders its system expects.
            </EmptyDescription>
          </EmptyHeader>
          {addButton}
        </Empty>
      </PageLayout>
    );
  }

  return (
    <PageLayout title="Devices" subtitle="Pick a device to sync it, or add another.">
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
        {addButton}
      </div>
    </PageLayout>
  );
}
