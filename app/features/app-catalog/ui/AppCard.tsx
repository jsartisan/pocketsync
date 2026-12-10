import {
  IconBrandGooglePlay,
  IconCircleCheck,
  IconDownload,
  IconExternalLink,
  IconLock,
  IconLockOpen,
} from '@tabler/icons-react';
import { Badge } from 'ui/components/Badge';
import { Button } from 'ui/components/Button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from 'ui/components/Card';
import { Icon } from 'ui/components/Icon';

import type { AppStatus, AppUnlock } from '@/types/app';

export type AppCardProps = {
  app: AppStatus;
  installing: boolean;
  disabled: boolean;
  onInstall: (app: AppStatus) => void;
};

function describeUnlock({ game, libraryGames }: AppUnlock): string {
  if (libraryGames.length === 0) return `Needs ${game} in your library`;
  if (libraryGames.length === 1) return `Uses ${libraryGames[0]} from your library`;
  return `Uses ${libraryGames[0]} and ${libraryGames.length - 1} more from your library`;
}

/** One app: what it does, what in the library it uses, and how to get it on this device. */
export function AppCard({ app, installing, disabled, onInstall }: AppCardProps) {
  const handleInstall = () => onInstall(app);
  const handleOpen = () => window.util.openExternalLink(app.url);
  const unlocked = !!app.unlock && app.unlock.libraryGames.length > 0;

  const renderAction = () => {
    if (app.installed) {
      return (
        <Badge variant="success">
          <Icon icon={IconCircleCheck} size="xxs" />
          Installed
        </Badge>
      );
    }
    if (app.source === 'download') {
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
    }
    if (app.source === 'play-store') {
      return (
        <Button size="sm" variant="outline" onPress={handleOpen}>
          <Icon icon={IconBrandGooglePlay} size="xs" />
          Play Store
        </Button>
      );
    }
    return (
      <Button size="sm" variant="outline" onPress={handleOpen}>
        <Icon icon={IconExternalLink} size="xs" />
        Website
      </Button>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{app.name}</CardTitle>
        <CardDescription>{app.description}</CardDescription>
        <CardAction>{renderAction()}</CardAction>
      </CardHeader>
      {app.unlock ? (
        <CardContent>
          <span
            className={
              unlocked
                ? 'flex items-center gap-1.5 text-xs font-medium'
                : 'text-muted-foreground flex items-center gap-1.5 text-xs'
            }
          >
            <Icon icon={unlocked ? IconLockOpen : IconLock} size="xs" />
            {describeUnlock(app.unlock)}
          </span>
        </CardContent>
      ) : null}
    </Card>
  );
}
