import { Icon } from 'ui/components/Icon';
import { Focusable } from 'react-aria-components';
import { IconCircleCheck } from '@tabler/icons-react';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';

import type { RomRowState } from '../model/shelf';
import { RomMissingIcon } from './RomMissingIcon';

export type RomStateIconProps = {
  state: RomRowState;
};

/** Marks a game in a list as installed on this device, or as missing its file. */
export function RomStateIcon({ state }: RomStateIconProps) {
  if (state === 'missing') return <RomMissingIcon />;
  if (state !== 'installed') return null;
  return (
    <TooltipTrigger delay={0}>
      <Focusable>
        <span role="img" aria-label="Installed" className="text-success inline-flex">
          <Icon icon={IconCircleCheck} size="xxs" />
        </span>
      </Focusable>
      <Tooltip>Installed on this device</Tooltip>
    </TooltipTrigger>
  );
}
