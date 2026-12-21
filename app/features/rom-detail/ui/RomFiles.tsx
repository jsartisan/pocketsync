import { IconFileZip } from '@tabler/icons-react';
import { Icon } from 'ui/components/Icon';

import type { Rom } from '@/types/rom';
import { getHashRow } from '@/features/rom-detail/lib/hash-row';
import { formatBytes } from '@/utils/number.utils';
import { FilePath } from '@/shared/ui/FilePath';

import { RomHashRow } from './RomHashRow';
import { RomPatchButton } from './RomPatchButton';

export type RomFilesProps = {
  rom: Rom;
};

/** The game's file on the library drive, with its size, path and hashes, and a way to patch it. */
export function RomFiles({ rom }: RomFilesProps) {
  const hashRow = getHashRow(rom);
  return (
    <div className="bg-card flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex items-center gap-3">
        <div className="bg-secondary grid size-10 shrink-0 place-items-center rounded-md">
          <Icon icon={IconFileZip} size="md" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{rom.filename}</p>
          <p className="text-muted-foreground text-xs">{formatBytes(rom.size)}</p>
        </div>
      </div>
      <FilePath
        path={rom.filePath}
        className="bg-secondary rounded-sm px-2 py-1.5 font-mono text-[11px] break-all"
      />
      <ul className="flex flex-col">
        <RomHashRow label={hashRow.label} hash={hashRow.hash} />
        {rom.fileCrc32 ? <RomHashRow label="CRC32" hash={rom.fileCrc32} /> : null}
      </ul>
      <RomPatchButton rom={rom} disabled={false} />
    </div>
  );
}
