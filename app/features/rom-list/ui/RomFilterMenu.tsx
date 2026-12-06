import { SubmenuTrigger } from 'react-aria-components';
import { Menu, MenuItem, MenuSeparator, MenuTrigger } from 'ui/components/Menu';
import {
  FilterMenuButton,
  FilterMenuOptions,
  FilterMenuRow,
  filterValueLabel,
} from 'ui/components/FilterMenu';

import {
  ACHIEVEMENT_OPTIONS,
  AVAILABILITY_OPTIONS,
  activeFilterCount,
  type RomListFilters,
} from '../model/rom-list-filters';

type Option<T extends string> = { id: T; label: string };

export type RomFilterMenuProps = {
  filters: RomListFilters;
  systemOptions: Option<RomListFilters['systems'][number]>[];
  regionOptions: Option<string>[];
  /** The system page has its system fixed, so it hides that filter. */
  showSystemFilter: boolean;
  onChange: (filters: RomListFilters) => void;
};

function labelsFor<T extends string>(options: Option<T>[], values: T[]) {
  return options.filter((option) => values.includes(option.id)).map((option) => option.label);
}

export function RomFilterMenu({
  filters,
  systemOptions,
  regionOptions,
  showSystemFilter,
  onChange,
}: RomFilterMenuProps) {
  const active = activeFilterCount(filters);
  const handleClear = () =>
    onChange({ ...filters, systems: [], regions: [], achievements: [], availability: [] });

  return (
    <MenuTrigger>
      <FilterMenuButton active={active} />
      <Menu aria-label="Filters" placement="bottom end" className="w-64">
        <SubmenuTrigger>
          <FilterMenuRow
            label="Status"
            value={filterValueLabel(
              labelsFor(AVAILABILITY_OPTIONS, filters.availability),
              'statuses'
            )}
          />
          <FilterMenuOptions
            label="Status"
            options={AVAILABILITY_OPTIONS}
            value={filters.availability}
            onChange={(availability) => onChange({ ...filters, availability })}
          />
        </SubmenuTrigger>
        <SubmenuTrigger>
          <FilterMenuRow
            label="RetroAchievements"
            value={filterValueLabel(labelsFor(ACHIEVEMENT_OPTIONS, filters.achievements), 'kinds')}
          />
          <FilterMenuOptions
            label="RetroAchievements"
            options={ACHIEVEMENT_OPTIONS}
            value={filters.achievements}
            onChange={(achievements) => onChange({ ...filters, achievements })}
          />
        </SubmenuTrigger>
        {showSystemFilter ? (
          <SubmenuTrigger>
            <FilterMenuRow
              label="System"
              value={filterValueLabel(labelsFor(systemOptions, filters.systems), 'systems')}
            />
            <FilterMenuOptions
              label="System"
              options={systemOptions}
              value={filters.systems}
              onChange={(systems) => onChange({ ...filters, systems })}
            />
          </SubmenuTrigger>
        ) : null}
        <SubmenuTrigger>
          <FilterMenuRow
            label="Region"
            value={filterValueLabel(labelsFor(regionOptions, filters.regions), 'regions')}
          />
          <FilterMenuOptions
            label="Region"
            options={regionOptions}
            value={filters.regions}
            onChange={(regions) => onChange({ ...filters, regions })}
          />
        </SubmenuTrigger>
        {active ? <MenuSeparator /> : null}
        {active ? (
          <MenuItem id="clear" onAction={handleClear}>
            Clear all filters
          </MenuItem>
        ) : null}
      </Menu>
    </MenuTrigger>
  );
}
