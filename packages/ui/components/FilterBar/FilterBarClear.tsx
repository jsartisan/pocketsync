'use client';

import { IconCircleX } from '@tabler/icons-react';
import { Button as RACButton } from 'react-aria-components';

import { Icon } from '../Icon';

export function FilterBarClear({ onPress }: { onPress: () => void }) {
  return (
    <RACButton
      onPress={onPress}
      aria-label="Clear all filters"
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/40 shrink-0 cursor-pointer rounded-sm outline-none focus-visible:ring-[3px]"
    >
      <Icon icon={IconCircleX} size="sm" />
    </RACButton>
  );
}
