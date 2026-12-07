import { cn } from 'ui/lib/utils';
import { Focusable } from 'react-aria-components';
import {
  IconArrowsMaximize,
  IconCircleCheck,
  IconRosetteDiscountCheck,
  IconTrash,
} from '@tabler/icons-react';
import { Badge } from 'ui/components/Badge';
import { Button } from 'ui/components/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';
import { Icon } from 'ui/components/Icon';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';

import { getSystemDisplayName } from '@/utils/systems';
import { TagsEditor } from '@/entities/rom/ui/TagsEditor';
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { DeleteRomDialog } from '@/entities/rom/ui/DeleteRomDialog';
import { useRomMetadataQuery } from '@/entities/rom/hooks/useRomMetadataQuery';
import { formatImportDate } from '@/features/rom-detail/lib/format';
import { formatBytes } from '@/utils/number.utils';
import { getHashRow } from '@/features/rom-detail/lib/hash-row';
import { useRetroAchievementsEnabled } from '@/entities/settings/hooks/useRetroAchievementsConfigQuery';
import { useInstalledRomsQuery } from '@/entities/rom/hooks/useInstalledRomsQuery';
import { useUpdateRomMutation } from '@/entities/rom/hooks/useRomMutations';
import { useDeleteRom } from '@/features/rom-detail/model/useDeleteRom';

import { RomTitle } from './RomTitle';
import { RomHashRow } from './RomHashRow';
import { RomDetailCover } from './RomDetailCover';
import { RomPlayActions } from './RomPlayActions';
import { RomPatchButton } from './RomPatchButton';
import { RomAchievements } from './RomAchievements';
import { RomMissingFileAlert } from './RomMissingFileAlert';

export type RomDetailPanelProps = {
  romId: string;
  onDeleted: () => void;
  onOpenPage: (romId: string) => void;
  className?: string;
};

/** The selected ROM's file details, RetroAchievements progress, tags, and delete action. */
export function RomDetailPanel({ romId, onDeleted, onOpenPage, className }: RomDetailPanelProps) {
  const { data: roms } = useRomsQuery();
  const rom = roms?.find((r) => r.id === romId);
  const raEnabled = useRetroAchievementsEnabled();
  const metadataQuery = useRomMetadataQuery(rom, raEnabled);
  const updateRom = useUpdateRomMutation();
  const { data: installedIds } = useInstalledRomsQuery();
  const deleteRom = useDeleteRom(rom, onDeleted);

  if (!rom) return null;

  const installed = installedIds?.has(romId) ?? false;
  const updating = updateRom.isPending;
  const deleting = deleteRom.deleting;
  const showAchievements = rom.verified && raEnabled;
  const metadataLoading = metadataQuery.isLoading;
  const hashRow = getHashRow(rom);
  const details = [
    { label: 'Size', value: formatBytes(rom.size) },
    { label: 'Region', value: rom.region },
    { label: 'Imported on', value: formatImportDate(rom.createdAt.getTime()) },
    { label: 'Filename', value: rom.filename },
  ];

  const handleTagsChange = (tags: string[]) => updateRom.mutate({ id: romId, update: { tags } });
  const handleFavoriteChange = (favorite: boolean) =>
    updateRom.mutate({ id: romId, update: { favorite } });
  const handleOpenPage = () => onOpenPage(romId);

  return (
    <Card className={cn('h-full min-h-0 overflow-y-auto', className)}>
      <CardHeader>
        <CardTitle>
          <RomTitle
            rom={rom}
            metadata={metadataQuery.data}
            showIcon={showAchievements}
            loading={metadataLoading}
            disabled={deleting}
            updating={updating}
            onFavoriteChange={handleFavoriteChange}
          />
        </CardTitle>
        <CardDescription className="flex items-center justify-between gap-2">
          <span>{getSystemDisplayName(rom.system)}</span>
          <span className="flex items-center gap-1.5">
            {installed ? (
              <Badge variant="secondary">
                <Icon icon={IconCircleCheck} size="xxs" />
                Installed
              </Badge>
            ) : null}
            {rom.verified ? (
              <TooltipTrigger>
                <Focusable>
                  <span className="rounded-full" tabIndex={0}>
                    <Badge variant="secondary">
                      <Icon icon={IconRosetteDiscountCheck} size="xxs" />
                      Verified
                    </Badge>
                  </span>
                </Focusable>
                <Tooltip>Verified ROM with RetroAchievements support</Tooltip>
              </TooltipTrigger>
            ) : null}
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <RomDetailCover rom={rom} />
        <RomPlayActions rom={rom} installed={installed} disabled={deleting} />
        <Button variant="outline" size="sm" onPress={handleOpenPage}>
          <Icon icon={IconArrowsMaximize} size="xs" />
          Open game page
        </Button>
        <RomMissingFileAlert rom={rom} />
        {showAchievements ? (
          <RomAchievements loading={metadataLoading} metadata={metadataQuery.data} />
        ) : null}
        <ul className="flex flex-col">
          {details.map(({ label, value }) => (
            <li key={label} className="flex flex-wrap items-center justify-between gap-2 py-1">
              <span className="text-muted-foreground text-xs uppercase">{label}:</span>
              <span className="text-sm">{value}</span>
            </li>
          ))}
          <RomHashRow label={hashRow.label} hash={hashRow.hash} />
        </ul>
        <TagsEditor tags={rom.tags ?? []} onChange={handleTagsChange} />
        <div className="mt-4 flex flex-col gap-2">
          <RomPatchButton rom={rom} disabled={deleting} />
          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            isDisabled={updating}
            isPending={deleting}
            onPress={deleteRom.open}
          >
            <Icon icon={IconTrash} size="xs" />
            Delete
          </Button>
        </div>
      </CardContent>
      <DeleteRomDialog {...deleteRom.dialogProps} />
    </Card>
  );
}
