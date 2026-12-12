import { IconAlertTriangle } from '@tabler/icons-react';
import { Alert, AlertDescription, AlertIcon } from 'ui/components/Alert';
import { Skeleton } from 'ui/components/Skeleton';

import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { EmulatorList } from '@/features/emulator-setup/ui/EmulatorList';
import { SystemFilesCard } from '@/features/emulator-setup/ui/SystemFilesCard';
import { AppGrid } from '@/features/app-catalog/ui/AppGrid';
import { AppSection } from '@/features/app-catalog/ui/AppSection';
import { PortGrid } from '@/features/app-catalog/ui/PortGrid';
import { PortCatalog } from '@/features/app-catalog/ui/PortCatalog';
import { groupApps, type AppSectionId } from '@/features/app-catalog/model/group-apps';
import { useAppsQuery } from '@/entities/app/hooks/useAppsQuery';
import { usePortsQuery } from '@/entities/app/hooks/usePortsQuery';

const SECTIONS: { id: AppSectionId; title: string; description: string }[] = [
  {
    id: 'frontend',
    title: 'Frontends',
    description: 'Launchers that show your games and open them in their emulators.',
  },
  {
    id: 'locked-port',
    title: 'More ports',
    description: 'Native versions of games. Each one needs your own copy of the game.',
  },
  {
    id: 'driver',
    title: 'Drivers',
    description: 'GPU drivers that other apps load to run games faster.',
  },
  {
    id: 'pc',
    title: 'PC games',
    description: 'Apps for your Steam, GOG and Epic games. They work apart from your library.',
  },
];

export function AppsPage() {
  const { data: apps = [], isPending } = useAppsQuery();
  const sections = groupApps(apps);
  const unlocked = sections.get('unlocked');
  const ports = usePortsQuery();
  const allPorts = ports.data ?? [];
  const unlockedPorts = allPorts.filter((port) => port.libraryGames.length > 0);

  return (
    <PageLayout title="Apps">
      <div className="flex max-w-3xl flex-col gap-8">
        {unlocked || unlockedPorts.length > 0 ? (
          <AppSection
            title="Unlocked by your library"
            description="Ports that build a game from a copy already in your library."
          >
            {unlocked ? <AppGrid apps={unlocked} /> : null}
            {unlockedPorts.length > 0 ? <PortGrid ports={unlockedPorts} /> : null}
          </AppSection>
        ) : null}
        <AppSection title="Emulators" description="What plays your library's games on this device.">
          <EmulatorList />
          <SystemFilesCard />
        </AppSection>
        {isPending ? <Skeleton className="h-40 w-full" /> : null}
        {SECTIONS.map(({ id, title, description }) => {
          const entries = sections.get(id);
          if (!entries) return null;
          return (
            <AppSection key={id} title={title} description={description}>
              <AppGrid apps={entries} />
            </AppSection>
          );
        })}
        {ports.isError ? (
          <Alert variant="warning" appearance="tinted">
            <AlertIcon icon={IconAlertTriangle} />
            <AlertDescription>{ports.error.message}</AlertDescription>
          </Alert>
        ) : null}
        {allPorts.length > 0 ? (
          <AppSection
            title="All ports"
            description={
              allPorts[0].installHere
                ? "Every Android port in the Recompa catalog. Each installs from its author's release."
                : 'Every Android port in the Recompa catalog. Install them from Pocketsync on your Android device.'
            }
          >
            <PortCatalog ports={allPorts} />
          </AppSection>
        ) : null}
      </div>
    </PageLayout>
  );
}
