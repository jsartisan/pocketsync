import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconDownload, IconFolderOpen } from '@tabler/icons-react';

import { useMediaDownloadStatus } from '@/shared/lib/media-progress';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import {
  useChooseLibraryPathMutation,
  useDownloadMediaMutation,
} from '@/entities/rom/hooks/useMediaMutations';

import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';
import { DownloadProgress } from './DownloadProgress';
import { SteamGridDbKeyRow } from './SteamGridDbKeyRow';

export function MediaSection() {
  const { data: settings } = useAppSettingsQuery();
  const chooseLibraryPath = useChooseLibraryPathMutation();
  const downloadMedia = useDownloadMediaMutation();
  const status = useMediaDownloadStatus();

  const handleChooseLibraryPath = () => chooseLibraryPath.mutate();
  const handleDownload = () => downloadMedia.mutate();

  const libraryDescription = settings?.libraryPath ? (
    <span className="font-mono text-xs break-all">{settings.libraryPath}</span>
  ) : (
    'The Emulation folder of your master library, the one with roms in it. Pocketsync finds it when you import games from it, or you can pick it here.'
  );

  return (
    <SettingsSection title="Covers">
      <SettingRow title="Library folder" description={libraryDescription}>
        <Button
          size="sm"
          variant="secondary"
          isPending={chooseLibraryPath.isPending}
          onPress={handleChooseLibraryPath}
        >
          <Icon icon={IconFolderOpen} size="sm" />
          Choose
        </Button>
      </SettingRow>
      <SteamGridDbKeyRow />
      <SettingRow
        title="Download covers"
        description="Box art, screenshots and title screens from libretro-thumbnails, saved in media/<system>/ with the names ES-DE reads. Games it lacks, such as Switch games, get their cover from SteamGridDB. Games that already have a cover are skipped."
      >
        <Button size="sm" isPending={downloadMedia.isPending} onPress={handleDownload}>
          <Icon icon={IconDownload} size="sm" />
          Download
        </Button>
      </SettingRow>
      {status ? <DownloadProgress {...status} running={downloadMedia.isPending} /> : null}
    </SettingsSection>
  );
}
