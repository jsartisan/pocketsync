import { useState } from 'react';
import { cn } from 'ui/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from 'ui/components/Card';

import type { Rom } from '@/types/rom';
import { pluralize } from '@/utils/string.utils';
import type { Shelf } from '@/entities/rom/model/shelf';
import { TagsEditor } from '@/entities/rom/ui/TagsEditor';
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { useUpdateRomMutation } from '@/entities/rom/hooks/useRomMutations';
import { commonTags, retag } from '@/features/rom-actions/model/common-tags';

import { DeleteFromLibraryButton } from './DeleteFromLibraryButton';
import { RemoveFromDeviceButton } from './RemoveFromDeviceButton';

export type RomActionPanelProps = {
  shelf: Shelf;
  romIds: string[];
  onDeleted: () => void;
  className?: string;
};

/**
 * Bulk tag editing for the selected ROMs, and the delete that fits the list: from the library, or
 * only this device's copies.
 */
export function RomActionPanel({ shelf, romIds, onDeleted, className }: RomActionPanelProps) {
  const { data: allRoms } = useRomsQuery();
  const updateRom = useUpdateRomMutation();
  const [updating, setUpdating] = useState(false);

  const romsById = new Map((allRoms ?? []).map((rom) => [rom.id, rom]));
  const selected: Rom[] = [];
  for (const id of romIds) {
    const rom = romsById.get(id);
    if (rom) selected.push(rom);
  }
  const tags = commonTags(selected);
  const count = romIds.length;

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

  return (
    <Card className={cn('h-full min-h-0 overflow-y-auto', className)}>
      <CardHeader>
        <CardTitle>
          {count} {pluralize(count, 'game')} selected
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-8">
        <TagsEditor tags={tags} loading={updating} onChange={handleTagsChange} />
        {shelf === 'device' ? (
          <RemoveFromDeviceButton romIds={romIds} isDisabled={updating} onRemoved={onDeleted} />
        ) : (
          <DeleteFromLibraryButton romIds={romIds} isDisabled={updating} onDeleted={onDeleted} />
        )}
      </CardContent>
    </Card>
  );
}
