import { IconCircleCheck, IconDownload, IconRefresh } from '@tabler/icons-react';
import { Badge } from 'ui/components/Badge';
import { Button } from 'ui/components/Button';
import { Icon } from 'ui/components/Icon';

import type { EmulatorStatus } from '@/types/emulator';
import { getSystemDisplayName } from '@/utils/systems';
import { SystemBadge } from '@/entities/rom/ui/SystemBadge';

export type EmulatorRowProps = {
  emulator: EmulatorStatus;
  installing: boolean;
  disabled: boolean;
  onInstall: (emulator: EmulatorStatus) => void;
};

/** One emulator, the library's systems it plays, its version, and its state on this device. */
export function EmulatorRow({ emulator, installing, disabled, onInstall }: EmulatorRowProps) {
  const systemNames = emulator.systems.map(getSystemDisplayName).join(', ');
  const handleInstall = () => onInstall(emulator);

  const renderState = () => {
    if (emulator.state === 'installed') {
      return (
        <Badge variant="success">
          <Icon icon={IconCircleCheck} size="xxs" />
          Installed
        </Badge>
      );
    }
    if (emulator.state === 'unavailable') {
      return <Badge variant="outline">Not available here yet</Badge>;
    }
    if (emulator.state === 'update-available') {
      return (
        <Button
          size="sm"
          variant="outline"
          isPending={installing}
          isDisabled={disabled}
          onPress={handleInstall}
        >
          <Icon icon={IconRefresh} size="xs" />
          Update
        </Button>
      );
    }
    return (
      <Button
        size="sm"
        variant="outline"
        isPending={installing}
        isDisabled={disabled}
        onPress={handleInstall}
      >
        <Icon icon={IconDownload} size="xs" />
        Install
      </Button>
    );
  };

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="flex min-w-0 grow flex-col gap-1.5">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-medium">{emulator.name}</span>
          {emulator.installedVersion ? (
            <span className="text-muted-foreground text-xs">{emulator.installedVersion}</span>
          ) : null}
          {emulator.latestVersion ? (
            <Badge variant="info" size="sm">
              Update available: {emulator.latestVersion}
            </Badge>
          ) : null}
        </span>
        <span className="flex flex-wrap items-center gap-1" title={systemNames}>
          {emulator.systems.map((system) => (
            <SystemBadge key={system} code={system} />
          ))}
        </span>
        {emulator.note ? (
          <span className="text-muted-foreground text-xs">{emulator.note}</span>
        ) : null}
      </div>
      {renderState()}
    </li>
  );
}
