import type { GameInfoAndUserProgress } from '@retroachievements/api';
import { Link } from 'ui/components/Link';

import type { Rom } from '@/types/rom';
import { getSystemDisplayName } from '@/utils/systems';
import { TagsEditor } from '@/entities/rom/ui/TagsEditor';
import { useCurrentShelf } from '@/entities/rom/hooks/useCurrentShelf';
import { useUpdateRomMutation } from '@/entities/rom/hooks/useRomMutations';
import { formatImportDate } from '@/features/rom-detail/lib/format';
import { formatBytes } from '@/utils/number.utils';

import { RomFactList } from './RomFactList';
import { RomMissingFileAlert } from './RomMissingFileAlert';

export type RomOverviewProps = {
  rom: Rom;
  metadata: GameInfoAndUserProgress | null | undefined;
};

/** What the game is: system, region, RetroAchievements metadata when known, and its tags. */
export function RomOverview({ rom, metadata }: RomOverviewProps) {
  const updateRom = useUpdateRomMutation();
  const shelf = useCurrentShelf();
  const handleTagsChange = (tags: string[]) => updateRom.mutate({ id: rom.id, update: { tags } });

  const facts = [
    {
      label: 'System',
      value: (
        <Link
          to="/$shelf/systems/$system"
          params={{ shelf, system: rom.system }}
          variant="vanilla"
          className="font-normal"
        >
          {getSystemDisplayName(rom.system)}
        </Link>
      ),
    },
    { label: 'Region', value: rom.region },
    { label: 'Released', value: metadata?.released },
    { label: 'Genre', value: metadata?.genre },
    { label: 'Developer', value: metadata?.developer },
    { label: 'Publisher', value: metadata?.publisher },
    { label: 'Size', value: formatBytes(rom.size) },
    { label: 'Added', value: formatImportDate(rom.createdAt.getTime()) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <RomMissingFileAlert rom={rom} />
      <RomFactList facts={facts} />
      <section className="flex flex-col gap-2">
        <h2 className="text-muted-foreground text-[11px] font-semibold tracking-wide uppercase">
          Tags
        </h2>
        <TagsEditor
          tags={rom.tags ?? []}
          loading={updateRom.isPending}
          onChange={handleTagsChange}
        />
      </section>
    </div>
  );
}
