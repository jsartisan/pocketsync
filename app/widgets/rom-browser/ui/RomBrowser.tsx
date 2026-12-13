import { useState } from 'react';
import { toast } from 'ui/components/Toast';
import { useIsMobile } from 'ui/hooks/useIsMobile';
import { Alert, AlertDescription } from 'ui/components/Alert';
import { haptic } from '@pocketsync/native-feel/haptics';
import { Outlet, useChildMatches, useNavigate } from '@tanstack/react-router';

import type { Rom } from '@/types/rom';
import type { SystemCode } from '@/types/system';
import type { LibraryLayout, SmartCollection } from '@/types/settings';
import { getSystemDisplayName } from '@/utils/systems';
import { RomList } from '@/features/rom-list/ui/RomList';
import { RomStats } from '@/features/rom-list/ui/RomStats';
import { AppToolbar } from '@/widgets/app-toolbar/ui/AppToolbar';
import { thisDeviceName } from '@/shared/lib/this-device';
import { useShelfRoms } from '@/entities/rom/hooks/useShelfRoms';
import { romRowState, type Shelf } from '@/entities/rom/model/shelf';
import { RomFilterPanel } from '@/features/rom-list/ui/RomFilterPanel';
import { RomSearchField } from '@/features/rom-list/ui/RomSearchField';
import { RomLayoutPicker } from '@/features/rom-list/ui/RomLayoutPicker';
import { RomFavoritesToggle } from '@/features/rom-list/ui/RomFavoritesToggle';
import { RomSelectToggle } from '@/features/rom-list/ui/RomSelectToggle';
import { useAppSettingsQuery } from '@/entities/settings/hooks/useAppSettingsQuery';
import { useUpdateAppSettingsMutation } from '@/entities/settings/hooks/useUpdateAppSettingsMutation';
import { RomActionPanel } from '@/features/rom-actions/ui/RomActionPanel';
import { useRemoveRomsMutation } from '@/entities/rom/hooks/useRomMutations';
import {
  EMPTY_FILTERS,
  filterRoms,
  type RomListFilters,
} from '@/features/rom-list/model/rom-list-filters';

import { ShelfHeading } from './ShelfHeading';
import { LibraryScopeChips } from './LibraryScopeChips';
import { NothingInstalled } from './NothingInstalled';
import { DeleteCollectionButton } from './DeleteCollectionButton';
import { MobileSelection } from './MobileSelection';

export type RomBrowserScope =
  | { mode: 'all' }
  | { mode: 'tag'; tag: string }
  | { mode: 'system'; system: SystemCode }
  | { mode: 'collection'; collection: SmartCollection };

export type RomBrowserProps = {
  shelf: Shelf;
  scope: RomBrowserScope;
};

function romsInScope(roms: Rom[], scope: RomBrowserScope) {
  switch (scope.mode) {
    case 'tag':
      return roms.filter((rom) => (rom.tags ?? []).includes(scope.tag));
    case 'system':
      return roms.filter((rom) => rom.system === scope.system);
    case 'collection':
      return filterRoms(roms, { ...scope.collection.filters, query: '' }).roms;
    case 'all':
      return roms;
  }
}

function scopeText(shelf: Shelf, scope: RomBrowserScope) {
  switch (scope.mode) {
    case 'tag':
      return { placeholder: `Search ${scope.tag}`, label: `ROMs tagged "${scope.tag}"` };
    case 'system': {
      const name = getSystemDisplayName(scope.system);
      return { placeholder: `Search ${name}`, label: `${name} ROMs` };
    }
    case 'collection':
      return {
        placeholder: `Search ${scope.collection.name}`,
        label: `ROMs in ${scope.collection.name}`,
      };
    case 'all':
      return shelf === 'device'
        ? {
            placeholder: `Search this ${thisDeviceName()}`,
            label: `ROMs on this ${thisDeviceName()}`,
          }
        : { placeholder: 'Search the library', label: 'ROMs in the library' };
  }
}

function gameRoute(shelf: Shelf, scope: RomBrowserScope, romId: string) {
  switch (scope.mode) {
    case 'tag':
      return {
        to: '/$shelf/tags/$tag/games/$romId',
        params: { shelf, tag: scope.tag, romId },
      } as const;
    case 'system':
      return {
        to: '/$shelf/systems/$system/games/$romId',
        params: { shelf, system: scope.system, romId },
      } as const;
    case 'collection':
      return {
        to: '/$shelf/collections/$collectionId/games/$romId',
        params: { shelf, collectionId: scope.collection.id, romId },
      } as const;
    case 'all':
      return { to: '/$shelf/games/$romId', params: { shelf, romId } } as const;
  }
}

function uniqueOptions<T extends string>(values: T[], label: (value: T) => string) {
  return [...new Set(values.filter(Boolean))]
    .map((id) => ({ id, label: label(id) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** The ROM list screens: toolbar, search and filters, the list, and bulk actions for the selection. */
export function RomBrowser({ shelf, scope }: RomBrowserProps) {
  const { roms: allRoms, installedIds, isPending } = useShelfRoms(shelf);
  const removeRoms = useRemoveRomsMutation();
  const { data: settings } = useAppSettingsQuery();
  const updateSettings = useUpdateAppSettingsMutation();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const gameOpen = useChildMatches().length > 0;
  const savedLayout = settings?.libraryLayout ?? 'list';
  // Details columns don't fit a phone, so it shows as the list there.
  const layout = isMobile && savedLayout === 'details' ? 'list' : savedLayout;
  const favoritesOnly = settings?.favoritesOnly ?? false;
  const [filters, setFilters] = useState<RomListFilters>(EMPTY_FILTERS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);

  const missingRoms =
    shelf === 'library'
      ? allRoms.filter((rom) => !rom.filePathExists && !rom.volumeDisconnected)
      : [];
  const driveUnplugged = shelf === 'library' && allRoms.some((rom) => rom.volumeDisconnected);
  const scoped = romsInScope(allRoms, scope);
  const { roms, size, total } = filterRoms(
    favoritesOnly ? scoped.filter((rom) => rom.favorite) : scoped,
    filters
  );
  const text = scopeText(shelf, scope);
  const statsLabel = favoritesOnly ? `favorite ${text.label}` : text.label;

  const handleQueryChange = (query: string) => setFilters({ ...filters, query });
  const handleFilterUnavailable = () => setFilters({ ...filters, availability: ['missing'] });
  const handleClearSelection = () => setSelectedIds([]);
  const handleSelectModeChange = (on: boolean) => {
    setSelectMode(on);
    if (!on) handleClearSelection();
  };
  const handleStopSelecting = () => handleSelectModeChange(false);

  const handleSelectionChange = (ids: string[]) => {
    // A long press starts selecting on a phone; a tap from the motor confirms it, as in native lists.
    if (isMobile && selectedIds.length === 0 && ids.length > 0) haptic();
    setSelectedIds(ids);
  };
  const handleOpenRom = (romId: string) => {
    setSelectedIds([]);
    void navigate(gameRoute(shelf, scope, romId));
  };

  const stateOf = (rom: Rom) => romRowState(rom, shelf, installedIds);
  const handleLayoutChange = (libraryLayout: LibraryLayout) =>
    updateSettings.mutate({ libraryLayout });
  const handleFavoritesOnlyChange = (favoritesOnly: boolean) =>
    updateSettings.mutate({ favoritesOnly });
  const handleRemoveUnavailable = () =>
    removeRoms.mutate(
      { ids: missingRoms.map((rom) => rom.id) },
      {
        onSuccess: () => {
          setFilters({ ...filters, availability: [] });
          toast.success('Unavailable ROMs removed.');
        },
      }
    );

  return (
    <div className="relative flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col" inert={gameOpen}>
        <AppToolbar
          actions={<ShelfHeading shelf={shelf} />}
          unavailableCount={missingRoms.length}
          onFilterUnavailable={handleFilterUnavailable}
          onRemoveUnavailable={handleRemoveUnavailable}
          search={
            <>
              <RomSearchField
                value={filters.query}
                placeholder={text.placeholder}
                onChange={handleQueryChange}
              />
              <RomFilterPanel
                filters={filters}
                systemOptions={uniqueOptions(
                  allRoms.map((rom) => rom.system),
                  getSystemDisplayName
                )}
                regionOptions={uniqueOptions(
                  allRoms.map((rom) => rom.region),
                  (region) => region
                )}
                showSystemFilter={scope.mode !== 'system'}
                resultCount={roms.length}
                canSaveCollection={scope.mode !== 'collection'}
                onChange={setFilters}
              />
              <RomSelectToggle isSelected={selectMode} onChange={handleSelectModeChange} />
              <RomFavoritesToggle isSelected={favoritesOnly} onChange={handleFavoritesOnlyChange} />
              <RomLayoutPicker value={layout} onChange={handleLayoutChange} />
              {scope.mode === 'collection' ? (
                <DeleteCollectionButton collection={scope.collection} />
              ) : null}
            </>
          }
        />
        {isMobile ? <LibraryScopeChips shelf={shelf} scope={scope} /> : null}
        {driveUnplugged ? (
          <Alert variant="warning" appearance="tinted" className="mx-5 mb-2 w-auto max-md:mx-3">
            <AlertDescription>
              Your library drive is unplugged. Games on this {thisDeviceName()} still play. Plug it
              in to add more.
            </AlertDescription>
          </Alert>
        ) : null}
        {shelf === 'device' && !isPending && allRoms.length === 0 ? (
          <NothingInstalled />
        ) : (
          <>
            <RomStats total={total} filtered={roms.length} size={size} label={statsLabel} />
            <div className="min-h-0 flex-1">
              <RomList
                roms={roms}
                layout={layout}
                loading={isPending}
                selectedIds={selectedIds}
                selectMode={selectMode}
                onSelectionChange={handleSelectionChange}
                stateOf={stateOf}
                onOpen={handleOpenRom}
              />
            </div>
          </>
        )}
      </div>
      {selectedIds.length > 0 && !isMobile ? (
        <div className="w-[clamp(320px,28%,520px)] shrink-0 p-2" inert={gameOpen}>
          <RomActionPanel shelf={shelf} romIds={selectedIds} onDeleted={handleClearSelection} />
        </div>
      ) : null}
      {isMobile ? (
        <MobileSelection
          shelf={shelf}
          romIds={selectedIds}
          isOpen={!gameOpen && (selectMode || selectedIds.length > 0)}
          onDone={handleStopSelecting}
          onDeleted={handleClearSelection}
        />
      ) : null}
      <Outlet />
    </div>
  );
}
