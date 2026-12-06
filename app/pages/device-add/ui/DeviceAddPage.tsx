import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { StorageDevicePicker } from '@/features/device-add/ui/StorageDevicePicker';

export function DeviceAddPage() {
  return (
    <PageLayout
      title="Add Device"
      subtitle={
        <>
          Select an SD card to sync your ROMs. Pocketsync will automatically organize and copy your
          games into the correct folders for your device’s operating system (e.g.,{' '}
          <code>Roms/GBA</code>) when you’re ready.
        </>
      }
    >
      <StorageDevicePicker />
    </PageLayout>
  );
}
