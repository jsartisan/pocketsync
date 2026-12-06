import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconRefresh } from '@tabler/icons-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

import type { SyncOptions } from '@/types/electron-api';
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { useRomStatsQuery } from '@/entities/rom/hooks/useRomStatsQuery';

import { TagPicker } from './TagPicker';
import { SyncOptionCheckbox } from './SyncOptionCheckbox';
import { syncActions, useIsAnySyncActive } from '../model/sync-store';
import { estimateSyncTime, formatFileSize } from '../lib/sync-estimate';

export type TagSyncCardProps = {
  deviceId: string;
  isDeviceConnected: boolean;
  romBasePath?: string;
};

const DEFAULT_OPTIONS: SyncOptions = {
  cleanDestination: false,
  verifyFiles: true,
  useCleanNames: true,
};

export function TagSyncCard({ deviceId, isDeviceConnected, romBasePath }: TagSyncCardProps) {
  const { data: roms = [] } = useRomsQuery();
  const { stats } = useRomStatsQuery();
  const isAnySyncActive = useIsAnySyncActive();
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [options, setOptions] = useState<SyncOptions>(DEFAULT_OPTIONS);

  let romCount = 0;
  let totalBytes = 0;
  for (const rom of roms) {
    if (!selectedTags.some((tag) => rom.tags?.includes(tag))) continue;
    romCount++;
    totalBytes += rom.size;
  }

  const canStartSync = isDeviceConnected && selectedTags.length > 0 && !isAnySyncActive;

  const handleStartSync = () =>
    void syncActions.start({ deviceId, tagIds: selectedTags, options, romCount, totalBytes });
  const handleCleanDestination = (cleanDestination: boolean) =>
    setOptions((current) => ({ ...current, cleanDestination }));
  const handleCleanNames = (useCleanNames: boolean) =>
    setOptions((current) => ({ ...current, useCleanNames }));
  const handleVerifyFiles = (verifyFiles: boolean) =>
    setOptions((current) => ({ ...current, verifyFiles }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tags to Sync</CardTitle>
        <CardDescription>
          Syncing copies your selected ROMs to the device. Existing ROMs and saves stay safe unless
          you choose to clean the destination first.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <TagPicker
          tags={Object.values(stats.tagStats)}
          selected={selectedTags}
          onChange={setSelectedTags}
        />
        <div className="flex flex-col gap-1">
          <Button
            className="min-w-48 self-start"
            isDisabled={!canStartSync}
            onPress={handleStartSync}
          >
            <Icon icon={IconRefresh} size="sm" />
            Start Sync
          </Button>
          {romCount > 0 ? (
            <p className="text-muted-foreground text-xs">
              Syncing {romCount} ROMs ({formatFileSize(totalBytes)}) will take approximately{' '}
              {estimateSyncTime(totalBytes)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          <SyncOptionCheckbox
            label="Clean destination before sync"
            description={
              <>
                Removes everything in <code>{romBasePath}</code> before syncing
              </>
            }
            isSelected={options.cleanDestination}
            onChange={handleCleanDestination}
          />
          <SyncOptionCheckbox
            label="Simplify filenames"
            description='Copies as "Super Metroid.sfc" instead of "Super Metroid (Japan, USA) (En,Ja).sfc"'
            isSelected={options.useCleanNames}
            onChange={handleCleanNames}
          />
          <SyncOptionCheckbox
            label="Verify files after copy"
            description="Double-checks your ROMs made it safely (a little slower but safer)"
            isSelected={options.verifyFiles}
            onChange={handleVerifyFiles}
          />
        </div>
      </CardContent>
    </Card>
  );
}
