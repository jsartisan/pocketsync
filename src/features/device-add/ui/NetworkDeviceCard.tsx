import { useState } from 'react';
import { Icon } from 'ui/components/Icon';
import { Button } from 'ui/components/Button';
import { IconWifi } from '@tabler/icons-react';
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from 'ui/components/Card';

import { NetworkDeviceDialog } from './NetworkDeviceDialog';

/** Entry point for devices that sync over Wi-Fi instead of a mounted card. */
export function NetworkDeviceCard() {
  const [isDialogOpen, setDialogOpen] = useState(false);

  const handleOpen = () => setDialogOpen(true);
  const handleClose = () => setDialogOpen(false);

  return (
    <Card variant="outline" className="mb-6">
      <CardHeader>
        <CardTitle>Steam Deck on Wi-Fi</CardTitle>
        <CardDescription>
          Sync straight to the Deck’s SD card or internal storage, with no card reader.
        </CardDescription>
        <CardAction>
          <Button variant="outline" onPress={handleOpen}>
            <Icon icon={IconWifi} size="sm" />
            Connect over Wi-Fi
          </Button>
        </CardAction>
      </CardHeader>
      <NetworkDeviceDialog isOpen={isDialogOpen} onClose={handleClose} />
    </Card>
  );
}
