import { cn } from 'ui/lib/utils';
import { Icon } from 'ui/components/Icon';
import { IconFilterStar } from '@tabler/icons-react';
import { ScrollFade } from 'ui/components/ScrollFade';
import { LinkButton } from 'ui/components/LinkButton';

import { getSystemDisplayName } from '@/utils/systems';
import { orderSystems } from '@/shared/lib/order-systems';
import { useRomStatsQuery } from '@/entities/rom/hooks/useRomStatsQuery';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';

import type { RomBrowserScope } from './RomBrowser';

export type LibraryScopeChipsProps = {
  scope: RomBrowserScope;
};

const CHIP = 'border-input shrink-0 rounded-full border px-3';
const CURRENT = 'bg-foreground text-background border-foreground hover:bg-foreground/90';

/** On a phone, the collections, systems and tags the sidebar lists, as one row of chips above the games. */
export function LibraryScopeChips({ scope }: LibraryScopeChipsProps) {
  const { stats } = useRomStatsQuery();
  const { data: settings } = useAppSettingsQuery();
  const systems = orderSystems(stats.systemCounts, settings?.systemOrder);
  const tags = Object.values(stats.tagStats)
    .map(({ tag }) => tag)
    .sort((a, b) => a.localeCompare(b));

  const collections = settings?.smartCollections ?? [];

  if (systems.length < 2 && tags.length === 0 && collections.length === 0) return null;

  return (
    <ScrollFade
      orientation="horizontal"
      aria-label="Systems and tags"
      className="flex shrink-0 gap-2 overflow-x-auto px-4 pb-2"
    >
      <LinkButton
        to="/library"
        variant="ghost"
        size="sm"
        className={cn(CHIP, scope.mode === 'all' && CURRENT)}
      >
        All games
      </LinkButton>
      {collections.map((collection) => (
        <LinkButton
          key={collection.id}
          to="/collections/$collectionId"
          params={{ collectionId: collection.id }}
          variant="ghost"
          size="sm"
          className={cn(
            CHIP,
            scope.mode === 'collection' && scope.collection.id === collection.id && CURRENT
          )}
        >
          <Icon icon={IconFilterStar} size="sm" />
          {collection.name}
        </LinkButton>
      ))}
      {systems.map(([code, count]) => (
        <LinkButton
          key={code}
          to="/systems/$system"
          params={{ system: code }}
          variant="ghost"
          size="sm"
          className={cn(CHIP, scope.mode === 'system' && scope.system === code && CURRENT)}
        >
          {getSystemDisplayName(code)}
          <span className="opacity-60">{count}</span>
        </LinkButton>
      ))}
      {tags.map((tag) => (
        <LinkButton
          key={tag}
          to="/tags/$tag"
          params={{ tag }}
          variant="ghost"
          size="sm"
          className={cn(
            CHIP,
            'border-dashed',
            scope.mode === 'tag' && scope.tag === tag && CURRENT
          )}
        >
          {tag}
        </LinkButton>
      ))}
    </ScrollFade>
  );
}
