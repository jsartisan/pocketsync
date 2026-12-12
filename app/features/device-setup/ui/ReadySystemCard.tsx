import { Badge } from 'ui/components/Badge';
import { LinkButton } from 'ui/components/LinkButton';
import { cn } from 'ui/lib/utils';

import { pluralize } from '@/utils/string.utils';
import { formatBytes } from '@/utils/number.utils';
import { getSystemDisplayName } from '@/utils/systems';

import { SystemArt } from './SystemArt';
import type { ReadySystem } from '../model/device-systems';

export type ReadySystemCardProps = {
  system: ReadySystem;
};

/** A system set up on this device, with what plays it. Opens the system's games on this device. */
export function ReadySystemCard({ system }: ReadySystemCardProps) {
  const emulator = system.emulator;
  const count = system.gamesHere.length;
  const version = emulator?.installedVersion ? ` ${emulator.installedVersion}` : '';
  return (
    <LinkButton
      to="/$shelf/systems/$system"
      params={{ shelf: 'device', system: system.system }}
      variant="ghost"
      className={cn(
        'bg-card shadow-card h-auto flex-col items-stretch gap-1 rounded-xl p-3 text-left whitespace-normal',
        'hover:bg-accent'
      )}
    >
      <SystemArt system={system.system} className="my-1 h-24 w-full" />
      <span className="flex items-center gap-2">
        <span className="flex-1 truncate text-sm font-semibold">
          {getSystemDisplayName(system.system)}
        </span>
        {emulator?.state === 'update-available' ? (
          <Badge variant="warning" size="xs">
            Update
          </Badge>
        ) : null}
      </span>
      <span className="text-muted-foreground truncate text-xs">
        {emulator?.name}
        {version}
      </span>
      <span className="text-muted-foreground truncate text-xs">
        {count} {pluralize(count, 'game')} · {formatBytes(system.bytesHere)}
      </span>
    </LinkButton>
  );
}
