import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconBrandSteam } from '@tabler/icons-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

import { useAddGamesToSteamMutation } from '@/entities/device/hooks/useDeviceMutations';

import { DeckSetupResults } from './DeckSetupResults';

export type SteamShortcutsCardProps = {
  deviceId: string;
};

/** Puts each synced game in Steam's library, so it launches from Game Mode with its art. */
export function SteamShortcutsCard({ deviceId }: SteamShortcutsCardProps) {
  const addGames = useAddGamesToSteamMutation();
  const handlePress = () => addGames.mutate(deviceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add games to Steam</CardTitle>
        <CardDescription>
          Adds every synced game to your Steam library with its cover art, so it starts in RetroArch
          straight from Game Mode. Close Steam first. Running it again updates the list.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div>
          <Button isPending={addGames.isPending} onPress={handlePress}>
            <Icon icon={IconBrandSteam} size="sm" />
            {addGames.isPending ? 'Adding games…' : 'Add games to Steam'}
          </Button>
        </div>
        {addGames.data ? <DeckSetupResults results={addGames.data} /> : null}
      </CardContent>
    </Card>
  );
}
