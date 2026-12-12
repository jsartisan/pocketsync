import type { AppStatus } from '@/types/app';
import { useInstallAppMutation } from '@/entities/app/hooks/useInstallAppMutation';

import { AppCard } from './AppCard';

export type AppGridProps = {
  apps: AppStatus[];
};

/** The cards of one section, two across when there is room. */
export function AppGrid({ apps }: AppGridProps) {
  const installApp = useInstallAppMutation();
  const busy = installApp.isPending;
  const handleInstall = (app: AppStatus) => installApp.mutate(app);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {apps.map((app) => (
        <AppCard
          key={app.id}
          app={app}
          installing={busy && installApp.variables?.id === app.id}
          disabled={busy}
          onInstall={handleInstall}
        />
      ))}
    </div>
  );
}
