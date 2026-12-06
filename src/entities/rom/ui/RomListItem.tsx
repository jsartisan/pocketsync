import { Icon } from 'ui/components/Icon';
import { Focusable } from 'react-aria-components';
import { IconAlertCircle } from '@tabler/icons-react';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';

import type { Rom } from '@/types/rom';

import { SystemBadge } from './SystemBadge';

export type RomListItemProps = {
  rom: Rom;
};

export function RomListItem({ rom }: RomListItemProps) {
  const available = !!rom.filePathExists || !!rom.volumeDisconnected;
  return (
    <div className={available ? 'flex items-center gap-2' : 'flex items-center gap-2 opacity-50'}>
      <SystemBadge code={rom.system} />
      <span
        className={
          available ? 'truncate font-medium' : 'text-muted-foreground truncate font-medium'
        }
      >
        {rom.displayName}
      </span>
      <span className="text-muted-foreground text-xs whitespace-nowrap">{rom.region}</span>
      {available ? null : (
        <TooltipTrigger delay={0}>
          <Focusable>
            <span role="img" aria-label="File not found" className="text-warning inline-flex">
              <Icon icon={IconAlertCircle} size="xxs" />
            </span>
          </Focusable>
          <Tooltip>File not found</Tooltip>
        </TooltipTrigger>
      )}
    </div>
  );
}
