import { IconFileDiff } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';

import type { Rom } from '@/types/rom';
import { usePatchRomMutation } from '@/entities/rom/hooks/useRomMutations';

export type RomPatchButtonProps = { rom: Rom; disabled: boolean };

/** Applies an IPS, BPS or UPS patch, such as a translation, as a new copy of the game. */
export function RomPatchButton({ rom, disabled }: RomPatchButtonProps) {
  const patchRom = usePatchRomMutation();
  const handlePress = () => patchRom.mutate(rom.id);
  return (
    <Button
      variant="outline"
      size="sm"
      className="w-full"
      isDisabled={disabled || !rom.filePathExists}
      isPending={patchRom.isPending}
      onPress={handlePress}
    >
      <Icon icon={IconFileDiff} size="xs" />
      Apply patch…
    </Button>
  );
}
