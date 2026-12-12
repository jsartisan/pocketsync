import { AppToolbar } from '@/widgets/app-toolbar/ui/AppToolbar';
import { DeviceSetupWizard } from '@/features/device-setup/ui/DeviceSetupWizard';

export function DeviceSetupPage() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppToolbar />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-6 px-5 pt-2">
          <DeviceSetupWizard />
        </div>
      </div>
    </div>
  );
}
