import { useState } from 'react';
import { Focusable } from 'react-aria-components';
import type { GameExtendedAchievementEntityWithUserProgress } from '@retroachievements/api';
import { Avatar } from 'ui/components/Avatar';
import { MediaImage } from 'ui/components/MediaImage';
import { Skeleton } from 'ui/components/Skeleton';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';

import { formatAchievementDate, raBadgeUrl } from '@/features/rom-detail/lib/format';

type Achievement = GameExtendedAchievementEntityWithUserProgress;

export type RecentAchievementsProps = {
  loading: boolean;
  achievements?: Record<number, Achievement>;
};

const MAX_AVATARS = 4;

function earnedNewestFirst(achievements: Record<number, Achievement> | undefined) {
  if (!achievements) return [];
  return Object.values(achievements)
    .filter((achievement) => achievement.dateEarned)
    .sort((a, b) => new Date(b.dateEarned).getTime() - new Date(a.dateEarned).getTime());
}

/** The latest unlock in full, then the next few as badges and a count of the rest. */
export function RecentAchievements({ loading, achievements }: RecentAchievementsProps) {
  const [failedBadge, setFailedBadge] = useState<string | null>(null);
  const recent = earnedNewestFirst(achievements);
  if (!loading && recent.length === 0) return null;

  const latest = recent[0];
  const latestBadgeUrl = latest?.badgeName ? raBadgeUrl(latest.badgeName) : undefined;
  const older = recent.slice(1, MAX_AVATARS + 1);
  const hiddenCount = recent.length - (MAX_AVATARS + 1);

  const handleBadgeError = () => setFailedBadge(latestBadgeUrl ?? null);

  return (
    <div className="flex flex-col select-none">
      <div className="text-muted-foreground mb-3 text-sm font-semibold">Recent Achievements</div>
      <div className="mb-1.5 flex gap-3">
        {failedBadge !== null && failedBadge === latestBadgeUrl ? null : (
          <MediaImage
            src={latestBadgeUrl}
            alt=""
            className="size-8.5 shrink-0 rounded-sm shadow-xs"
            onError={handleBadgeError}
          />
        )}
        {loading ? <Skeleton className="h-8.5 flex-1" /> : null}
        {!loading && latest ? (
          <div className="min-w-0 flex-1 self-center">
            <div className="text-muted-foreground mb-1.5 truncate text-sm leading-none">
              {latest.title}
            </div>
            <div className="truncate text-sm">{latest.description}</div>
          </div>
        ) : null}
      </div>
      <div className="text-muted-foreground mb-3 text-xs">
        {formatAchievementDate(latest?.dateEarned)}
      </div>
      <div className="flex -space-x-2">
        {older.map((achievement) => (
          <TooltipTrigger key={achievement.id}>
            <Focusable>
              <span className="rounded-full" tabIndex={0}>
                <Avatar
                  size="sm"
                  className="ring-card rounded-full ring-2"
                  imageClassName="rounded-full"
                  src={achievement.badgeName ? raBadgeUrl(achievement.badgeName) : undefined}
                  alt={achievement.title}
                  fallback={<span>{achievement.title?.charAt(0)?.toUpperCase() || '?'}</span>}
                />
              </span>
            </Focusable>
            <Tooltip placement="bottom">{`${achievement.title}: ${achievement.description}`}</Tooltip>
          </TooltipTrigger>
        ))}
        {hiddenCount > 0 ? (
          <Avatar
            size="sm"
            className="ring-card rounded-full ring-2"
            fallback={<span>{`+${hiddenCount}`}</span>}
          />
        ) : null}
      </div>
    </div>
  );
}
