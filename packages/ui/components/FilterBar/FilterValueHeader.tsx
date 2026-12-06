'use client';

import { IconChevronLeft } from '@tabler/icons-react';
import { Button as RACButton } from 'react-aria-components';

import { Icon } from '../Icon';

interface FilterValueHeaderProps {
  label: string;
  onBack: () => void;
}

export function FilterValueHeader({ label, onBack }: FilterValueHeaderProps) {
  return (
    <RACButton
      onPress={onBack}
      aria-label={`Back to filters from ${label}`}
      className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring/40 mb-1 flex h-7 w-full cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs font-medium outline-none focus-visible:ring-[3px]"
    >
      <Icon icon={IconChevronLeft} size="xs" className="shrink-0" />
      <span className="truncate">{label}</span>
    </RACButton>
  );
}
