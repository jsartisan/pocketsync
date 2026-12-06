import { Icon } from 'ui/components/Icon';
import { Focusable } from 'react-aria-components';
import { IconAlertCircle } from '@tabler/icons-react';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';

export function RomMissingIcon() {
  return (
    <TooltipTrigger delay={0}>
      <Focusable>
        <span role="img" aria-label="File not found" className="text-warning inline-flex">
          <Icon icon={IconAlertCircle} size="xxs" />
        </span>
      </Focusable>
      <Tooltip>File not found</Tooltip>
    </TooltipTrigger>
  );
}
