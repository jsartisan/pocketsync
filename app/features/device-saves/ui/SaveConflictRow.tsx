import { Button } from 'ui/components/Button';

import type { SystemCode } from '@/types/system';
import { formatBytes } from '@/utils/number.utils';
import type { SaveConflict, SaveCopy, SaveSide } from '@/types/saves';
import { getSystemDisplayName } from '@/utils/systems';

import { parseSaveKey } from '@/entities/device/lib/saves-summary';

export type SaveConflictRowProps = {
  conflict: SaveConflict;
  isPending: boolean;
  onKeep: (key: string, keep: SaveSide) => void;
};

function describeCopy(copy?: SaveCopy | null) {
  if (!copy) return 'missing';
  const written = copy.modified ? new Date(copy.modified).toLocaleString() : 'unknown time';
  return `${written}, ${formatBytes(copy.size)}`;
}

export function SaveConflictRow({ conflict, isPending, onKeep }: SaveConflictRowProps) {
  const { name, kind, system } = parseSaveKey(conflict.key);
  const handleKeepDevice = () => onKeep(conflict.key, 'device');
  const handleKeepLibrary = () => onKeep(conflict.key, 'library');

  return (
    <div className="flex flex-col gap-2 py-3">
      <div className="flex flex-col">
        <span className="font-medium break-all">{name}</span>
        <span className="text-muted-foreground text-xs">
          {getSystemDisplayName(system as SystemCode)} {kind}
        </span>
      </div>
      <dl className="text-muted-foreground grid grid-cols-[auto_1fr] gap-x-3 text-sm">
        <dt>On the device</dt>
        <dd>{describeCopy(conflict.device)}</dd>
        <dt>In the library</dt>
        <dd>{describeCopy(conflict.library)}</dd>
      </dl>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" isDisabled={isPending} onPress={handleKeepDevice}>
          Keep device copy
        </Button>
        <Button size="sm" variant="outline" isDisabled={isPending} onPress={handleKeepLibrary}>
          Keep library copy
        </Button>
      </div>
    </div>
  );
}
