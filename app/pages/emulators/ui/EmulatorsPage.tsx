import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { EmulatorList } from '@/features/emulator-setup/ui/EmulatorList';

export function EmulatorsPage() {
  return (
    <PageLayout
      title="Emulators"
      subtitle="The emulators your library's systems need on this device. Pocketsync downloads each one's official build."
    >
      <EmulatorList />
    </PageLayout>
  );
}
