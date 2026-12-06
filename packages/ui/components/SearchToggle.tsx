'use client';

import { useState } from 'react';
import { IconSearch, IconX } from '@tabler/icons-react';

import { cn } from '../lib/utils';
import { Icon } from './Icon';
import { Button } from './Button';
import { InputGroup, InputGroupAddon, InputGroupInput } from './InputGroup';

export interface SearchToggleProps {
  value: string;
  onChange: (value: string) => void;
  /** Called after the X or Escape empties the field and closes it. */
  onClose?: () => void;
  /** Names both the button and the field, such as `Search skills`. */
  label: string;
  placeholder?: string;
  maxLength?: number;
  /** Sizes the open field. */
  className?: string;
}

/**
 * A search icon button that opens into a search field in place, for a
 * toolbar. The field stays open while it holds text; the X or Escape empties
 * it, closes it and puts focus back on the button.
 */
export function SearchToggle({
  className,
  label,
  maxLength,
  onChange,
  onClose,
  placeholder,
  value,
}: SearchToggleProps) {
  const [mode, setMode] = useState<'closed' | 'open' | 'closed-by-user'>(
    'closed',
  );

  const close = () => {
    setMode('closed-by-user');
    onChange('');
    onClose?.();
  };

  if (mode !== 'open' && !value) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        autoFocus={mode === 'closed-by-user'}
        onPress={() => setMode('open')}
      >
        <Icon icon={IconSearch} size="sm" />
      </Button>
    );
  }

  return (
    <InputGroup
      size="sm"
      variant="bar"
      className={cn('animate-in fade-in w-48 sm:w-64', className)}
    >
      <InputGroupAddon>
        <Icon icon={IconSearch} size="xs" />
      </InputGroupAddon>
      <InputGroupInput
        autoFocus={mode === 'open'}
        aria-label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setMode('open')}
        onBlur={() => {
          if (!value) setMode('closed');
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') close();
        }}
      />
      <InputGroupAddon align="inline-end">
        <Button
          variant="ghost"
          size="icon-xxs"
          aria-label="Close search"
          onPress={close}
        >
          <Icon icon={IconX} size="xs" />
        </Button>
      </InputGroupAddon>
    </InputGroup>
  );
}
