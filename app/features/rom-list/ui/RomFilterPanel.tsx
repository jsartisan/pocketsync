import { Icon } from 'ui/components/Icon';
import { Modal } from 'ui/components/Modal';
import { Button } from 'ui/components/Button';
import { Popover } from 'ui/components/Popover';
import { IconX } from '@tabler/icons-react';
import { useIsMobile } from 'ui/hooks/useIsMobile';
import { FilterMenuButton } from 'ui/components/FilterMenu';
import { Dialog, DialogHeader, DialogTitle, DialogTrigger } from 'ui/components/Dialog';

import {
  ACHIEVEMENT_OPTIONS,
  AVAILABILITY_OPTIONS,
  activeFilterCount,
  type RomListFilters,
} from '../model/rom-list-filters';
import { FilterChipGroup } from './FilterChipGroup';
import { SaveCollectionForm } from './SaveCollectionForm';

type Option<T extends string> = { id: T; label: string };

export type RomFilterPanelProps = {
  filters: RomListFilters;
  systemOptions: Option<RomListFilters['systems'][number]>[];
  regionOptions: Option<string>[];
  /** The system page has its system fixed, so it hides that filter. */
  showSystemFilter: boolean;
  /** How many games the current filters leave, shown on the phone's close button. */
  resultCount: number;
  /** A collection page edits its own filters, so it offers no new collection. */
  canSaveCollection: boolean;
  onChange: (filters: RomListFilters) => void;
};

/** The library's filters as groups of chips: a popover on desktop, a bottom drawer on a phone. */
export function RomFilterPanel({
  filters,
  systemOptions,
  regionOptions,
  showSystemFilter,
  resultCount,
  canSaveCollection,
  onChange,
}: RomFilterPanelProps) {
  const isMobile = useIsMobile();
  const active = activeFilterCount(filters);
  const handleClear = () =>
    onChange({ ...filters, systems: [], regions: [], achievements: [], availability: [] });

  const body = (close: () => void) => (
    <>
      <DialogHeader className="flex-row items-center justify-between">
        <DialogTitle>Filters</DialogTitle>
        {isMobile ? (
          <Button variant="ghost" size="icon" aria-label="Close" onPress={close}>
            <Icon icon={IconX} size="sm" />
          </Button>
        ) : null}
      </DialogHeader>
      <div className="flex flex-col gap-4">
        <FilterChipGroup
          label="Status"
          options={AVAILABILITY_OPTIONS}
          value={filters.availability}
          onChange={(availability) => onChange({ ...filters, availability })}
        />
        <FilterChipGroup
          label="RetroAchievements"
          options={ACHIEVEMENT_OPTIONS}
          value={filters.achievements}
          onChange={(achievements) => onChange({ ...filters, achievements })}
        />
        {showSystemFilter ? (
          <FilterChipGroup
            label="System"
            options={systemOptions}
            value={filters.systems}
            onChange={(systems) => onChange({ ...filters, systems })}
          />
        ) : null}
        <FilterChipGroup
          label="Region"
          options={regionOptions}
          value={filters.regions}
          onChange={(regions) => onChange({ ...filters, regions })}
        />
      </div>
      {active && canSaveCollection ? (
        <SaveCollectionForm filters={filters} onSaved={close} />
      ) : null}
      <div className="flex items-center justify-between gap-2 pt-2">
        <Button variant="ghost" size="sm" isDisabled={!active} onPress={handleClear}>
          Clear all
        </Button>
        {isMobile ? (
          <Button onPress={close}>
            Show {resultCount} {resultCount === 1 ? 'game' : 'games'}
          </Button>
        ) : null}
      </div>
    </>
  );

  return (
    <DialogTrigger>
      <FilterMenuButton active={active} />
      {isMobile ? (
        <Modal>
          <Dialog aria-label="Filters" className="flex flex-col gap-4">
            {({ close }) => body(close)}
          </Dialog>
        </Modal>
      ) : (
        <Popover placement="bottom end" className="w-80">
          <Dialog
            aria-label="Filters"
            className="flex max-h-[70vh] flex-col gap-4 overflow-auto p-4"
          >
            {({ close }) => body(close)}
          </Dialog>
        </Popover>
      )}
    </DialogTrigger>
  );
}
