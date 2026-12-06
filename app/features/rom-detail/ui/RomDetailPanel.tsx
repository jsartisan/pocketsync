import { useState } from 'react';
import { cn } from 'ui/lib/utils';
import { Focusable } from 'react-aria-components';
import {
  IconAlertTriangle,
  IconBan,
  IconCircleCheck,
  IconRosetteDiscountCheck,
  IconTrash,
} from '@tabler/icons-react';
import { Alert, AlertDescription, AlertIcon } from 'ui/components/Alert';
import { Badge } from 'ui/components/Badge';
import { Button } from 'ui/components/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';

import { getSystemDisplayName } from '@/utils/systems';
import { TagsEditor } from '@/entities/rom/ui/TagsEditor';
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { DeleteRomDialog } from '@/entities/rom/ui/DeleteRomDialog';
import { useRomMetadataQuery } from '@/entities/rom/hooks/useRomMetadataQuery';
import { formatImportDate, formatSize } from '@/features/rom-detail/lib/format';
import { getHashRow } from '@/features/rom-detail/lib/hash-row';
import { useRetroAchievementsEnabled } from '@/entities/settings/hooks/useRetroAchievementsConfigQuery';
import { useInstalledRomsQuery } from '@/entities/rom/hooks/useInstalledRomsQuery';
import { useRemoveRomsMutation, useUpdateRomMutation } from '@/entities/rom/hooks/useRomMutations';

import { RomTitle } from './RomTitle';
import { RomHashRow } from './RomHashRow';
import { RomDetailCover } from './RomDetailCover';
import { RomPlayActions } from './RomPlayActions';
import { RomPatchButton } from './RomPatchButton';
import { RomAchievements } from './RomAchievements';

export type RomDetailPanelProps = { romId: string; onDeleted: () => void; className?: string };

/** The selected ROM's file details, RetroAchievements progress, tags, and delete action. */
export function RomDetailPanel({ romId, onDeleted, className }: RomDetailPanelProps) {
  const { data: roms } = useRomsQuery();
  const rom = roms?.find((r) => r.id === romId);
  const raEnabled = useRetroAchievementsEnabled();
  const metadataQuery = useRomMetadataQuery(rom, raEnabled);
  const updateRom = useUpdateRomMutation();
  const removeRoms = useRemoveRomsMutation();
  const { data: installedIds } = useInstalledRomsQuery();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  if (!rom) return null;

  const installed = installedIds?.has(romId) ?? false;
  const updating = updateRom.isPending;
  const deleting = removeRoms.isPending;
  const showAchievements = rom.verified && raEnabled;
  const metadataLoading = metadataQuery.isLoading;
  const fileMissing = !rom.filePathExists && !rom.volumeDisconnected;
  const hashRow = getHashRow(rom);
  const details = [
    { label: 'Size', value: formatSize(rom.size) },
    { label: 'Region', value: rom.region },
    { label: 'Imported on', value: formatImportDate(rom.createdAt.getTime()) },
    { label: 'Filename', value: rom.filename },
  ];

  const handleTagsChange = (tags: string[]) => updateRom.mutate({ id: romId, update: { tags } });
  const handleFavoriteChange = (favorite: boolean) =>
    updateRom.mutate({ id: romId, update: { favorite } });
  const handleOpenDeleteDialog = () => setDeleteDialogOpen(true);
  const handleDelete = (deleteFromDisk: boolean) => {
    const romName = rom.displayName || 'Unknown';
    removeRoms.mutate(
      { ids: [romId], deleteFile: deleteFromDisk },
      {
        onSuccess: () =>
          toast.success('Deleted', {
            description: deleteFromDisk
              ? `Deleted ${romName} and its file`
              : `Removed ${romName} from library`,
          }),
        onSettled: () => {
          setDeleteDialogOpen(false);
          onDeleted();
        },
      }
    );
  };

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
        {fileMissing ? (
          <Alert variant="warning" className="items-start">
            <AlertIcon icon={IconAlertTriangle} />
            <AlertDescription className="flex min-w-0 flex-col gap-2.5">
              <span>The ROM file could not be located. It may have been moved or deleted.</span>
              <code className="bg-foreground/10 block rounded-sm px-2 py-1.5 font-mono text-[10px] break-all">
                {rom.filePath}
              </code>
              <span className="text-xs opacity-85">
                Use the <strong>Delete</strong> button below to remove this ROM from your library.
              </span>
            </AlertDescription>
          </Alert>
        ) : null}
        {rom.volumeDisconnected ? (
          <Alert variant="warning" appearance="tinted">
            <AlertIcon icon={IconBan} />
            <AlertDescription>Drive not connected</AlertDescription>
          </Alert>
        ) : null}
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
            onPress={handleOpenDeleteDialog}
          >
            <Icon icon={IconTrash} size="xs" />
            Delete
          </Button>
        </div>
      </CardContent>
      <DeleteRomDialog
        isOpen={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete ROM"
        message={`Remove "${rom.displayName}" from your library?`}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </Card>
  );
}
