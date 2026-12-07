import { IconAlertTriangle, IconBan } from '@tabler/icons-react';
import { Alert, AlertDescription, AlertIcon } from 'ui/components/Alert';

import type { Rom } from '@/types/rom';
import { useInstalledRomsQuery } from '@/entities/rom/hooks/useInstalledRomsQuery';

export type RomMissingFileAlertProps = {
  rom: Rom;
};

/**
 * Says when the ROM's file is gone or its drive is unplugged; renders nothing otherwise, and
 * nothing for a game installed on this device, which plays from its own copy.
 */
export function RomMissingFileAlert({ rom }: RomMissingFileAlertProps) {
  const { data: installedIds } = useInstalledRomsQuery();
  if (installedIds?.has(rom.id)) return null;
  if (rom.volumeDisconnected) {
    return (
      <Alert variant="warning" appearance="tinted">
        <AlertIcon icon={IconBan} />
        <AlertDescription>Drive not connected</AlertDescription>
      </Alert>
    );
  }
  if (rom.filePathExists) return null;
  return (
    <Alert variant="warning" className="items-start">
      <AlertIcon icon={IconAlertTriangle} />
      <AlertDescription className="flex min-w-0 flex-col gap-2.5">
        <span>The ROM file could not be located. It may have been moved or deleted.</span>
        <code className="bg-foreground/10 block rounded-sm px-2 py-1.5 font-mono text-[10px] break-all">
          {rom.filePath}
        </code>
        <span className="text-xs opacity-85">
          Use <strong>Delete</strong> to remove this ROM from your library.
        </span>
      </AlertDescription>
    </Alert>
  );
}
