import { useState } from 'react';
import { cn } from 'ui/lib/utils';
import { IconTrash } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';
import { Card, CardContent, CardHeader, CardTitle } from 'ui/components/Card';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';

import type { Rom } from '@/types/rom';
import { pluralize } from '@/utils/string.utils';
import { TagsEditor } from '@/entities/rom/ui/TagsEditor';
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { DeleteRomDialog } from '@/entities/rom/ui/DeleteRomDialog';
import { commonTags, retag } from '@/features/rom-actions/model/common-tags';
import { useRemoveRomsMutation, useUpdateRomMutation } from '@/entities/rom/hooks/useRomMutations';

export type RomActionPanelProps = { romIds: string[]; onDeleted: () => void; className?: string };

/** Bulk tag editing and delete for a multi-ROM selection. */
export function RomActionPanel({ romIds, onDeleted, className }: RomActionPanelProps) {
  const { data: allRoms } = useRomsQuery();
  const updateRom = useUpdateRomMutation();
  const removeRoms = useRemoveRomsMutation();
  const [updating, setUpdating] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const romsById = new Map((allRoms ?? []).map((rom) => [rom.id, rom]));
  const selected: Rom[] = [];
  for (const id of romIds) {
    const rom = romsById.get(id);
    if (rom) selected.push(rom);
  }
  const tags = commonTags(selected);
  const count = romIds.length;
  const deleting = removeRoms.isPending;

  const handleTagsChange = async (newTags: string[]) => {
    setUpdating(true);
    try {
      await Promise.all(
        selected.map((rom) =>
          updateRom.mutateAsync({ id: rom.id, update: { tags: retag(rom, tags, newTags) } })
        )
      );
    } catch (error) {
      console.error(error);
    } finally {
      setUpdating(false);
    }
  };
  const handleOpenDeleteDialog = () => setDeleteDialogOpen(true);
  const handleDelete = (deleteFromDisk: boolean) =>
    removeRoms.mutate(
      { ids: romIds, deleteFile: deleteFromDisk },
      {
        onSuccess: () =>
          toast.success('Delete Successful', {
            description: deleteFromDisk
              ? `Deleted ${count} ${pluralize(count, 'ROM')} and their files.`
              : `Removed ${count} ${pluralize(count, 'ROM')} from library.`,
          }),
        onSettled: () => {
          setDeleteDialogOpen(false);
          onDeleted();
        },
      }
    );

  return (
    <Card className={cn('h-full min-h-0 overflow-y-auto', className)}>
      <CardHeader>
        <CardTitle>
          {count} {pluralize(count, 'game')} selected
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-8">
        <TagsEditor
          tags={tags}
          disabled={deleting}
          loading={updating}
          onChange={handleTagsChange}
        />
        <Button
          variant="destructive"
          size="sm"
          className="self-start"
          isDisabled={updating}
          isPending={deleting}
          onPress={handleOpenDeleteDialog}
        >
          <Icon icon={IconTrash} size="xs" />
          Delete
        </Button>
      </CardContent>
      <DeleteRomDialog
        isOpen={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete ROMs"
        message={`Remove ${count} ${pluralize(count, 'ROM')} from your library?`}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </Card>
  );
}
