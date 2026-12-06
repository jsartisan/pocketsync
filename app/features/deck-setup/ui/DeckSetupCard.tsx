import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconDownload } from '@tabler/icons-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

import { useSetupSteamDeckMutation } from '@/entities/device/hooks/useDeviceMutations';

import { DeckSetupResults } from './DeckSetupResults';

export type DeckSetupCardProps = {
  deviceId: string;
};

/** Installs ES-DE and RetroArch on the Deck Pocketsync runs on, pointed at the synced folders. */
export function DeckSetupCard({ deviceId }: DeckSetupCardProps) {
  const setup = useSetupSteamDeckMutation();
  const handlePress = () => setup.mutate(deviceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Set up emulators</CardTitle>
        <CardDescription>
          Installs ES-DE and RetroArch on this Deck, downloads the cores your games need, and points
          them at the synced games, BIOS and saves. Safe to run again. It skips what’s already done.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <Button isPending={setup.isPending} onPress={handlePress}>
            <Icon icon={IconDownload} size="sm" />
            {setup.isPending ? 'Setting up… this can take a few minutes' : 'Set up this Deck'}
          </Button>
        </div>
        {setup.data ? <DeckSetupResults results={setup.data} /> : null}
      </CardContent>
    </Card>
  );
}
