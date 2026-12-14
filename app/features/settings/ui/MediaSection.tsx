import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconDownload, IconFolderOpen } from '@tabler/icons-react';

import { FilePath } from '@/shared/ui/FilePath';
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
    <FilePath path={settings.libraryPath} className="font-mono text-xs break-all" />
  ) : (
    'The Emulation folder with your roms in it.'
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
        description="Box art and screenshots for games that don't have them yet."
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
