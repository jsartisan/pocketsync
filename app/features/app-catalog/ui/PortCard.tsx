import {
  IconBrandGithub,
  IconCircleCheck,
  IconDownload,
  IconLock,
  IconLockOpen,
} from '@tabler/icons-react';
import { Badge } from 'ui/components/Badge';
import { Button } from 'ui/components/Button';
import { Card, CardContent } from 'ui/components/Card';
import { Icon } from 'ui/components/Icon';
import { cn } from 'ui/lib/utils';

import type { PortStatus } from '@/types/app';

export type PortCardProps = {
  port: PortStatus;
  installing: boolean;
  disabled: boolean;
  onInstall: (port: PortStatus) => void;
};

function describeNeeds({ needs, libraryGames }: PortStatus): string | null {
  if (libraryGames.length > 0) return `Uses ${libraryGames[0]} from your library`;
  return needs ? `Needs ${needs}` : null;
}

/** One port from the Recompa catalog: its cover, what it needs, and an Install button. */
export function PortCard({ port, installing, disabled, onInstall }: PortCardProps) {
  const handleInstall = () => onInstall(port);
  const handleOpen = () => window.util.openExternalLink(port.url);
  const needs = describeNeeds(port);
  const unlocked = port.libraryGames.length > 0;

  const renderAction = () => {
    if (port.installed) {
      return (
        <Badge variant="success">
          <Icon icon={IconCircleCheck} size="xxs" />
          Installed
        </Badge>
      );
    }
    if (!port.installHere) {
      return (
        <Button size="sm" variant="outline" onPress={handleOpen}>
          <Icon icon={IconBrandGithub} size="xs" />
          GitHub
        </Button>
      );
    }
    if (!port.supported) return <Badge variant="outline">Needs newer Android</Badge>;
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
    <Card className="min-w-0">
      <CardContent className="flex min-w-0 items-start gap-3">
        {port.cover ? (
          <img
            src={port.cover}
            alt=""
            loading="lazy"
            className="bg-muted h-20 w-14 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div className="bg-muted h-20 w-14 shrink-0 rounded-md" />
        )}
        <div className="flex min-w-0 grow flex-col gap-1">
          <span className="text-sm leading-tight font-medium">{port.name}</span>
          <span className="text-muted-foreground text-xs">{port.platform}</span>
          {needs ? (
            <span
              className={cn(
                'flex items-start gap-1 text-xs',
                unlocked ? 'font-medium' : 'text-muted-foreground'
              )}
            >
              <Icon icon={unlocked ? IconLockOpen : IconLock} size="xs" className="shrink-0" />
              <span>{needs}</span>
            </span>
          ) : null}
        </div>
        <div className="shrink-0">{renderAction()}</div>
      </CardContent>
    </Card>
  );
}
