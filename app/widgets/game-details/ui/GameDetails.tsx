import type { ReactNode } from 'react';
import { IconDeviceGamepad2 } from '@tabler/icons-react';
import { Icon } from 'ui/components/Icon';
import { Badge } from 'ui/components/Badge';
import { Tabs, TabsList, TabsTrigger, TabPanel } from 'ui/components/Tabs';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from 'ui/components/Empty';

import { DeleteRomDialog } from '@/entities/rom/ui/DeleteRomDialog';
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { useRomCoverUrl } from '@/entities/rom/hooks/useRomCoversQuery';
import { useRomMetadataQuery } from '@/entities/rom/hooks/useRomMetadataQuery';
import { useInstalledRomsQuery } from '@/entities/rom/hooks/useInstalledRomsQuery';
import { useRetroAchievementsEnabled } from '@/entities/settings/hooks/useRetroAchievementsConfigQuery';
import { RomFiles } from '@/features/rom-detail/ui/RomFiles';
import { RomMedia } from '@/features/rom-detail/ui/RomMedia';
import { RomOverview } from '@/features/rom-detail/ui/RomOverview';
import { useDeleteRom } from '@/features/rom-detail/model/useDeleteRom';
import { RomAchievements } from '@/features/rom-detail/ui/RomAchievements';
import { raScreenshots } from '@/features/rom-detail/lib/ra-screenshots';

import { GameHero } from './GameHero';
import { useGoBack } from '../lib/useGoBack';
import { GameMoreMenu } from './GameMoreMenu';
import { GameHeaderBar } from './GameHeaderBar';

type GameTab = { id: string; label: string; count?: number; content: ReactNode };

export type GameDetailsProps = {
  romId: string;
};

/** A game's own screen: hero with its actions, then tabs for overview, achievements, files and media. */
export function GameDetails({ romId }: GameDetailsProps) {
  const { data: roms, isPending } = useRomsQuery();
  const rom = roms?.find((r) => r.id === romId);
  const raEnabled = useRetroAchievementsEnabled();
  const metadataQuery = useRomMetadataQuery(rom, raEnabled);
  const { data: installedIds } = useInstalledRomsQuery();
  const hasCover = useRomCoverUrl(romId) !== null;
  const goBack = useGoBack();
  const deleteRom = useDeleteRom(rom, goBack);

  const shell = (title: string, body: ReactNode) => (
    <div className="bg-background absolute inset-0 z-10 overflow-y-auto backdrop-blur-3xl overscroll-contain [scroll-timeline:--game-page_y] max-md:animate-in max-md:slide-in-from-right max-md:duration-200 max-md:ease-out">
      <GameHeaderBar
        title={title}
        onBack={goBack}
        actions={
          rom ? <GameMoreMenu isDisabled={deleteRom.deleting} onDelete={deleteRom.open} /> : null
        }
      />
      {body}
    </div>
  );

  if (!rom) {
    if (isPending) return shell('', null);
    return shell(
      '',
      <Empty className="pt-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon icon={IconDeviceGamepad2} size="md" />
          </EmptyMedia>
          <EmptyTitle>Game not in your library</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  const metadata = metadataQuery.data;
  const showAchievements = rom.verified && raEnabled;
  const tabs: GameTab[] = [
    { id: 'overview', label: 'Overview', content: <RomOverview rom={rom} metadata={metadata} /> },
  ];
  if (showAchievements) {
    tabs.push({
      id: 'achievements',
      label: 'Achievements',
      count: metadata?.numAchievements ?? rom.numAchievements,
      content: <RomAchievements loading={metadataQuery.isLoading} metadata={metadata} />,
    });
  }
  tabs.push(
    { id: 'files', label: 'Files', count: 1, content: <RomFiles rom={rom} /> },
    {
      id: 'media',
      label: 'Media',
      count: (hasCover ? 1 : 0) + raScreenshots(metadata).length,
      content: <RomMedia rom={rom} metadata={metadata} />,
    }
  );

  return shell(
    rom.displayName,
    <>
      <GameHero
        rom={rom}
        installed={installedIds?.has(romId) ?? false}
        releaseYear={metadata?.released?.match(/\d{4}/)?.[0]}
        disabled={deleteRom.deleting}
      />
      <Tabs className="mx-auto max-w-5xl gap-0 pb-10">
        <div className="bg-background sticky top-14 z-10 border-b md:top-12">
          <TabsList
            aria-label="Game sections"
            className="overflow-x-auto px-5 py-2 [scrollbar-width:none]"
          >
            {tabs.map((tab) => (
              <TabsTrigger key={tab.id} id={tab.id} className="shrink-0">
                {tab.label}
                {tab.count !== undefined ? (
                  <Badge variant="secondary" size="xs">
                    {tab.count}
                  </Badge>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {tabs.map((tab) => (
          <TabPanel key={tab.id} id={tab.id} className="px-5 pt-5">
            {tab.content}
          </TabPanel>
        ))}
      </Tabs>
      <DeleteRomDialog {...deleteRom.dialogProps} />
    </>
  );
}
