import { Skeleton } from 'ui/components/Skeleton';

import { PageLayout } from '@/widgets/page-layout/ui/PageLayout';
import { EmulatorList } from '@/features/emulator-setup/ui/EmulatorList';
import { SystemFilesCard } from '@/features/emulator-setup/ui/SystemFilesCard';
import { AppGrid } from '@/features/app-catalog/ui/AppGrid';
import { AppSection } from '@/features/app-catalog/ui/AppSection';
import { groupApps, type AppSectionId } from '@/features/app-catalog/model/group-apps';
import { useAppsQuery } from '@/entities/app/hooks/useAppsQuery';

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

  return (
    <PageLayout title="Apps">
      <div className="flex max-w-3xl flex-col gap-8">
        {unlocked ? (
          <AppSection
            title="Unlocked by your library"
            description="Ports that build a game from a copy already in your library."
          >
            <AppGrid apps={unlocked} />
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
      </div>
    </PageLayout>
  );
}
