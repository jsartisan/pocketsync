import { IconDownload, IconPlayerPlay, IconTrash } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';

import type { Rom } from '@/types/rom';
import {
  useInstallRomMutation,
  usePlayRomMutation,
  useRemoveInstalledRomMutation,
} from '@/entities/rom/hooks/useRomMutations';

export type RomPlayActionsProps = {
  rom: Rom;
  installed: boolean;
  disabled: boolean;
};

/**
 * Before a game is installed, Install on this device leads and Play opens the library's copy.
 * Once installed, Play leads with the local copy and the second button removes it.
 */
export function RomPlayActions({ rom, installed, disabled }: RomPlayActionsProps) {
  const playRom = usePlayRomMutation();
  const installRom = useInstallRomMutation();
  const removeInstalled = useRemoveInstalledRomMutation();
  const libraryFileReady = Boolean(rom.filePathExists);

  const handlePlay = () => playRom.mutate(rom.id);
  const handleInstall = () =>
    installRom.mutate({
      romId: rom.id,
      name: rom.displayName || rom.filename,
      system: rom.system,
    });
  const handleRemove = () => removeInstalled.mutate(rom.id);

  if (installed) {
    return (
      <div className="flex gap-2">
        <Button
          className="flex-1"
          isDisabled={disabled}
          isPending={playRom.isPending}
          onPress={handlePlay}
        >
          <Icon icon={IconPlayerPlay} size="xs" />
          Play
        </Button>
        <TooltipTrigger>
          <Button
            variant="outline"
            size="icon"
            aria-label="Remove from this device"
            isDisabled={disabled}
            isPending={removeInstalled.isPending}
            onPress={handleRemove}
          >
            <Icon icon={IconTrash} size="xs" />
          </Button>
          <Tooltip>Remove from this device. The library keeps its copy.</Tooltip>
        </TooltipTrigger>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <Button
        className="flex-1"
        isDisabled={!libraryFileReady || disabled}
        isPending={installRom.isPending}
        onPress={handleInstall}
      >
        <Icon icon={IconDownload} size="xs" />
        Install on this device
      </Button>
      <TooltipTrigger>
        <Button
          variant="outline"
          size="icon"
          aria-label="Play from library"
          isDisabled={!libraryFileReady || disabled}
          isPending={playRom.isPending}
          onPress={handlePlay}
        >
          <Icon icon={IconPlayerPlay} size="xs" />
        </Button>
        <Tooltip>Play from the library drive</Tooltip>
      </TooltipTrigger>
    </div>
  );
}
