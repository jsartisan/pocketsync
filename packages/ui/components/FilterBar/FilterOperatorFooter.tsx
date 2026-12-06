'use client';

import { IconCheck } from '@tabler/icons-react';
import { Button as RACButton } from 'react-aria-components';

import type { FilterOperator } from './types';

import { Icon } from '../Icon';
import { cn } from '../../lib/utils';
import { operatorLabels } from './filter-codec';

interface FilterOperatorFooterProps {
  operators: FilterOperator[];
  value: FilterOperator;
  onChange: (operator: FilterOperator) => void;
}

/**
 * "Is / Is not" rows under a value editor. Buttons rather than a second
 * ListBox: the bar's `Autocomplete` drives one collection with the arrow keys,
 * so the footer is reached with Tab and stays out of that loop.
 */
export function FilterOperatorFooter({
  onChange,
  operators,
  value,
}: FilterOperatorFooterProps) {
  if (operators.length < 2) return null;

  return (
    <div className="mt-1.5 border-t pt-1.5">
      {operators.map((operator) => (
        <RACButton
          key={operator}
          onPress={() => onChange(operator)}
          className={cn(
            'flex h-7 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm outline-none',
            'hover:bg-muted focus-visible:bg-muted',
          )}
        >
          <span className="flex size-4 shrink-0 items-center justify-center">
            {operator === value ? <Icon icon={IconCheck} size="xs" /> : null}
          </span>
          <span className="flex-1 text-left capitalize">
            {operatorLabels[operator]}
          </span>
        </RACButton>
      ))}
    </div>
  );
}
