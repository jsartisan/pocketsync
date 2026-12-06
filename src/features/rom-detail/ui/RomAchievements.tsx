import { IconExternalLink } from '@tabler/icons-react';
import type { GameInfoAndUserProgress } from '@retroachievements/api';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';

import { AchievementProgress } from './AchievementProgress';
import { RecentAchievements } from './RecentAchievements';

export type RomAchievementsProps = {
  loading: boolean;
  metadata: GameInfoAndUserProgress | null | undefined;
};

export function RomAchievements({ loading, metadata }: RomAchievementsProps) {
  const gameId = metadata?.id;
  const handleOpenPage = () => {
    if (gameId) window.util.openExternalLink(`https://retroachievements.org/game/${gameId}`);
  };

  return (
    <div className="flex flex-col">
      <AchievementProgress
        className="mb-4"
        loading={loading}
        total={metadata?.numAchievements}
        numSoftcore={metadata?.numAwardedToUser}
        numHardcore={metadata?.numAwardedToUserHardcore}
      />
      <RecentAchievements loading={loading} achievements={metadata?.achievements} />
      {gameId ? (
        <Button variant="link" size="sm" className="self-start px-0" onPress={handleOpenPage}>
          View on RetroAchievements
          <Icon icon={IconExternalLink} size="xs" />
        </Button>
      ) : null}
    </div>
  );
}
