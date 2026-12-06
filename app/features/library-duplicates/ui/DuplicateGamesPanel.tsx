import { useState } from 'react';
import type { Key } from 'react-aria-components';
import { Icon } from 'ui/components/Icon';
import { toast } from 'ui/components/Toast';
import { Button } from 'ui/components/Button';
import { IconTrash } from '@tabler/icons-react';
import { Select, SelectItem } from 'ui/components/Select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

import { ROM_REGIONS, type RomRegion } from '@/types/rom';
import { formatBytes } from '@/utils/number.utils';
import { useRomsQuery } from '@/entities/rom/hooks/useRomsQuery';
import { DeleteRomDialog } from '@/entities/rom/ui/DeleteRomDialog';
import { useRemoveRomsMutation } from '@/entities/rom/hooks/useRomMutations';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { PREFERRED_LANGUAGES, type PreferredLanguage } from '@/types/settings';
import { useUpdateAppSettingsMutation } from '@/entities/settings/hooks/useUpdateAppSettingsMutation';

import { findDuplicateGroups } from '../model/duplicate-groups';
import { DuplicateGroupItem } from './DuplicateGroupItem';

const REGION_OPTIONS = ROM_REGIONS.map((region) => ({ id: region, label: region }));

const LANGUAGE_LABELS: Record<PreferredLanguage, string> = {
  any: 'Any language',
  En: 'English',
  Ja: 'Japanese',
  Fr: 'French',
  De: 'German',
  Es: 'Spanish',
  It: 'Italian',
  Pt: 'Portuguese',
  Nl: 'Dutch',
  Sv: 'Swedish',
  Ko: 'Korean',
  Zh: 'Chinese',
};

const LANGUAGE_OPTIONS = PREFERRED_LANGUAGES.map((id) => ({ id, label: LANGUAGE_LABELS[id] }));

const isRegion = (key: Key | null): key is RomRegion => ROM_REGIONS.some((id) => id === key);
const isLanguage = (key: Key | null): key is PreferredLanguage =>
  PREFERRED_LANGUAGES.some((id) => id === key);

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Finds games the library holds more than one copy of (regions, revisions, alternate dumps),
 * keeps one by the preferred region and language, and removes the extras only after the user
 * confirms. Files stay on disk unless the user also ticks "Also delete from disk".
 */
export function DuplicateGamesPanel() {
  const { data: roms = [] } = useRomsQuery();
  const { data: settings } = useAppSettingsQuery();
  const updateSettings = useUpdateAppSettingsMutation();
  const removeRoms = useRemoveRomsMutation();
  const [keepOverrides, setKeepOverrides] = useState<Record<string, string>>({});
  const [isConfirmOpen, setConfirmOpen] = useState(false);

  const preference = {
    region: settings?.preferredRegion ?? 'USA',
    language: settings?.preferredLanguage ?? 'En',
  };
  const groups = findDuplicateGroups(roms, preference, keepOverrides);
  let extraCount = 0;
  let extraBytes = 0;
  const extraIds: string[] = [];
  for (const group of groups) {
    for (const extra of group.extras) {
      extraCount += 1;
      extraBytes += extra.size;
      extraIds.push(extra.id);
    }
  }

  const handleRegionChange = (key: Key | null) => {
    if (!isRegion(key)) return;
    setKeepOverrides({});
    updateSettings.mutate({ preferredRegion: key });
  };
  const handleLanguageChange = (key: Key | null) => {
    if (!isLanguage(key)) return;
    setKeepOverrides({});
    updateSettings.mutate({ preferredLanguage: key });
  };
  const handleKeepChange = (groupKey: string, romId: string) =>
    setKeepOverrides((current) => ({ ...current, [groupKey]: romId }));
  const handleReview = () => setConfirmOpen(true);
  const handleConfirm = (deleteFile: boolean) =>
    removeRoms.mutate(
      { ids: extraIds, deleteFile },
      {
        onSuccess: () => {
          setConfirmOpen(false);
          setKeepOverrides({});
          toast.success('Extra copies removed', {
            description: deleteFile
              ? `Deleted ${plural(extraCount, 'copy', 'copies')} from the library and the disk.`
              : `Removed ${plural(extraCount, 'copy', 'copies')} from the library. The files are still on disk.`,
          });
        },
      }
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Duplicate games</CardTitle>
        <CardDescription>
          Finds games you have more than one copy of, such as a USA and a Japan release or two
          revisions, and keeps one by your region and language. Pick a different copy to keep for
          any game. Nothing is removed until you confirm.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-3">
          <Select
            label="Preferred region"
            size="sm"
            className="w-44"
            items={REGION_OPTIONS}
            selectedKey={preference.region}
            onSelectionChange={handleRegionChange}
          >
            {(option) => <SelectItem id={option.id}>{option.label}</SelectItem>}
          </Select>
          <Select
            label="Preferred language"
            size="sm"
            className="w-44"
            items={LANGUAGE_OPTIONS}
            selectedKey={preference.language}
            onSelectionChange={handleLanguageChange}
          >
            {(option) => <SelectItem id={option.id}>{option.label}</SelectItem>}
          </Select>
        </div>
        {groups.length === 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">No game has more than one copy.</p>
        ) : (
          <>
            <p className="mt-4 text-sm">
              {plural(groups.length, 'game has', 'games have')} more than one copy.{' '}
              {plural(extraCount, 'extra copy uses', 'extra copies use')} {formatBytes(extraBytes)}.
            </p>
            <ul className="bg-card mt-3 max-h-96 divide-y overflow-auto rounded-md border p-3">
              {groups.map((group) => (
                <DuplicateGroupItem
                  key={group.key}
                  group={group}
                  isDisabled={removeRoms.isPending}
                  onKeepChange={handleKeepChange}
                />
              ))}
            </ul>
            <div className="mt-4">
              <Button variant="secondary" onPress={handleReview}>
                <Icon icon={IconTrash} size="sm" />
                Remove {plural(extraCount, 'extra copy', 'extra copies')}
              </Button>
            </div>
          </>
        )}
        <DeleteRomDialog
          isOpen={isConfirmOpen}
          onOpenChange={setConfirmOpen}
          title={`Remove ${plural(extraCount, 'extra copy', 'extra copies')}?`}
          message={`The ${plural(groups.length, 'game', 'games')} keep the copy selected above. The extras leave the library. Their files stay on disk unless you also delete them.`}
          loading={removeRoms.isPending}
          onConfirm={handleConfirm}
        />
      </CardContent>
    </Card>
  );
}
