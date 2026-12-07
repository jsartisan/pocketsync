import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { EmulatorList } from '@/features/emulator-setup/ui/EmulatorList';
import { SystemFilesCard } from '@/features/emulator-setup/ui/SystemFilesCard';

export function EmulatorsPage() {
  return (
    <PageLayout title="Emulators">
      <div className="flex max-w-2xl flex-col gap-4">
        <EmulatorList />
        <SystemFilesCard />
      </div>
    </PageLayout>
  );
}
