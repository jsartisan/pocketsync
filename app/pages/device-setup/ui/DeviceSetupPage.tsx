import { useSnapshot } from 'valtio';
import { Skeleton } from 'ui/components/Skeleton';

import { PageSection } from '@/shared/ui/PageSection';
import { AppToolbar } from '@/widgets/app-toolbar/ui/AppToolbar';
import { DeviceHome } from '@/features/device-setup/ui/DeviceHome';
import { EmulatorList } from '@/features/emulator-setup/ui/EmulatorList';
import { setupStore } from '@/features/device-setup/model/setup-store';
import { SystemFilesCard } from '@/features/emulator-setup/ui/SystemFilesCard';
import { DeviceSetupWizard } from '@/features/device-setup/ui/DeviceSetupWizard';
import { useDeviceSystems } from '@/features/device-setup/model/use-device-systems';

/**
 * This Device: its home once a system is set up, with the emulators and system files below, or the
 * setup wizard the first time and whenever the user adds systems.
 */
export function DeviceSetupPage() {
  const { step } = useSnapshot(setupStore);
  const device = useDeviceSystems();
  const atHome = step === 'home' && !!device && device.ready.length > 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppToolbar />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-8 px-5 pt-2 pb-8">
          {!device ? <Skeleton className="h-96 w-full rounded-xl" /> : null}
          {device && atHome ? (
            <>
              <DeviceHome ready={device.ready} more={device.more} />
              <PageSection
                title="Emulators and system files"
                description="What plays your games here, and the BIOS and keys some systems need."
              >
                <EmulatorList />
                <SystemFilesCard />
              </PageSection>
            </>
          ) : null}
          {device && !atHome ? <DeviceSetupWizard {...device} /> : null}
        </div>
      </div>
    </div>
  );
}
