'use client';

import type { Selection } from 'react-aria-components';

import { IconFilter2 } from '@tabler/icons-react';

import { Icon } from './Icon';
import { Badge } from './Badge';
import { Button } from './Button';
import { Menu, MenuItem } from './Menu';

/** A filter row's value: `Any`, one or two labels, or a count of `noun`. */
export function filterValueLabel(labels: string[], noun: string) {
  if (!labels.length) return 'Any';
  if (labels.length <= 2) return labels.join(', ');
  return `${labels.length} ${noun}`;
}

interface FilterMenuButtonProps {
  /** How many filters are on. */
  active: number;
}

/** The button that opens a filter menu, with a count of the filters on.
 *  Put it first inside a `MenuTrigger`. */
export function FilterMenuButton({ active }: FilterMenuButtonProps) {
  return (
    <Button
      variant={active ? 'secondary' : 'ghost'}
      size={active ? 'sm' : 'icon-sm'}
      aria-label={active ? `Filters, ${active} on` : 'Filters'}
    >
      <Icon icon={IconFilter2} size="sm" />
      {active ? <Badge variant="secondary">{active}</Badge> : null}
    </Button>
  );
}

interface FilterMenuRowProps {
  label: string;
  /** What the filter is set to, such as `Any`. */
  value: string;
}

/** A filter menu row that opens the filter's submenu: its name, then what
 *  it is set to, dimmed, before the chevron. Put it first inside a
 *  `SubmenuTrigger`. */
export function FilterMenuRow({ label, value }: FilterMenuRowProps) {
  return (
    <MenuItem textValue={label}>
      <span className="flex-1 truncate">{label}</span>
      <span className="text-muted-foreground mr-5 max-w-28 truncate">
        {value}
      </span>
    </MenuItem>
  );
}

interface FilterMenuOptionsProps<T extends string> {
  label: string;
  options: { id: T; label: string }[];
  /** Nothing picked means any. */
  value: T[];
  onChange: (value: T[]) => void;
}

/** A submenu of fixed values, each with a checkbox. It stays open, so
 *  several can be ticked in a row. */
export function FilterMenuOptions<T extends string>({
  label,
  onChange,
  options,
  value,
}: FilterMenuOptionsProps<T>) {
  const picked = (keys: Selection) =>
    options
      .filter((option) => keys === 'all' || keys.has(option.id))
      .map((option) => option.id);

  return (
    <Menu
      aria-label={label}
      className="w-44"
      selectionMode="multiple"
      selectedKeys={value}
      onSelectionChange={(keys) => onChange(picked(keys))}
    >
      {options.map((option) => (
        <MenuItem key={option.id} id={option.id}>
          {option.label}
        </MenuItem>
      ))}
    </Menu>
  );
}
