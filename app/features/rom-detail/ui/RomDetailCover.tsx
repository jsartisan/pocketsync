import { IconDownload } from '@tabler/icons-react';
import { cn } from 'ui/lib/utils';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';

import type { Rom } from '@/types/rom';
import { RomCover } from '@/entities/rom/ui/RomCover';
import { useRomCoverUrl } from '@/entities/rom/hooks/useRomCoversQuery';
import { useDownloadRomMediaMutation } from '@/entities/rom/hooks/useMediaMutations';

export type RomDetailCoverProps = {
  rom: Rom;
  className?: string;
};

/** The ROM's cover, with a button to download it when the library has none yet. */
export function RomDetailCover({ rom, className }: RomDetailCoverProps) {
  const hasCover = useRomCoverUrl(rom.id) !== null;
  const download = useDownloadRomMediaMutation();

  const handleDownload = () =>
    download.mutate(rom.id, {
      onSuccess: (found) => {
        if (!found) toast.info(`No cover found for ${rom.displayName}.`);
      },
    });

  return (
    <RomCover rom={rom} className={cn('mx-auto w-full max-w-48', className)}>
      {hasCover ? null : (
        <div className="absolute inset-x-0 bottom-0 flex justify-center p-3">
          <Button
            variant="outline"
            size="sm"
            isPending={download.isPending}
            onPress={handleDownload}
          >
            <Icon icon={IconDownload} size="xs" />
            Download cover
          </Button>
        </div>
      )}
    </RomCover>
  );
}
