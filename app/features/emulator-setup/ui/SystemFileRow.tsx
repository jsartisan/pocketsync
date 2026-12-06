import { IconCircleCheck } from '@tabler/icons-react';
import { Badge } from 'ui/components/Badge';
import { Icon } from 'ui/components/Icon';

import type { SystemFileStatus } from '@/types/emulator';

export type SystemFileRowProps = {
  file: SystemFileStatus;
};

/** One BIOS, key or firmware a system needs, and whether the library has it. */
export function SystemFileRow({ file }: SystemFileRowProps) {
  const renderState = () => {
    if (file.present) {
      return (
        <Badge variant="success">
          <Icon icon={IconCircleCheck} size="xxs" />
          Added
        </Badge>
      );
    }
    if (file.required) return <Badge variant="warning">Missing</Badge>;
    return <Badge variant="outline">Optional</Badge>;
  };

  return (
    <li className="flex items-center gap-3 py-2">
      <div className="flex min-w-0 grow flex-col">
        <span className="text-sm">{file.label}</span>
        <span className="text-muted-foreground text-xs">{file.description}</span>
      </div>
      {renderState()}
    </li>
  );
}
