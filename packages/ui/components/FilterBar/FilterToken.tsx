'use client';

import { IconX } from '@tabler/icons-react';
import { Button as RACButton } from 'react-aria-components';

import { Icon } from '../Icon';
import { cn } from '../../lib/utils';

interface FilterTokenProps {
  /** Left segment — "Vendor is" / "Status is not". */
  label: string;
  /** Right segment — the comma-joined values. */
  value: string;
  onEdit: () => void;
  onRemove: () => void;
}

/**
 * One applied filter as a two-segment pill. Pressing it reopens the field's
 * editor with the current values; the trailing ✕ drops just this filter.
 */
export function FilterToken({
  label,
  onEdit,
  onRemove,
  value,
}: FilterTokenProps) {
  return (
    <div data-slot="filter-token" className="flex shrink-0 items-center gap-1">
      <RACButton
        onPress={onEdit}
        aria-label={`Edit ${label} ${value} filter`}
        className={cn(
          'flex h-5 cursor-pointer items-center rounded-md text-xs outline-none',
          'focus-visible:ring-ring/40 focus-visible:ring-[3px]',
        )}
      >
        <span className="bg-muted text-foreground rounded-l-md rounded-r-xs py-0.5 pr-1 pl-1.5">
          {label}
        </span>
        <span className="bg-info/10 text-info rounded-l-xs rounded-r-md py-0.5 pr-1.5 pl-1">
          {value}
        </span>
      </RACButton>
      <RACButton
        onPress={onRemove}
        aria-label={`Remove ${label} filter`}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/40 cursor-pointer rounded-sm outline-none focus-visible:ring-[3px]"
      >
        <Icon icon={IconX} size="xs" />
      </RACButton>
    </div>
  );
}
