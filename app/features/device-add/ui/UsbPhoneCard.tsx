import { Badge } from 'ui/components/Badge';
import { Icon } from 'ui/components/Icon';
import { Card } from 'ui/components/Card';
import { IconDeviceMobile } from '@tabler/icons-react';

import type { UsbPhone } from '@/types/device';

const STATE_LABELS: Record<UsbPhone['state'], string> = {
  ready: 'Android',
  unauthorized: 'Waiting for permission',
  offline: 'Not responding',
};

const STATE_HINTS: Record<UsbPhone['state'], string> = {
  ready: 'Syncing to a phone over USB isn’t built yet. Add its SD card or choose a folder for now.',
  unauthorized: 'Unlock the phone and tap Allow on the USB debugging prompt, then refresh.',
  offline: 'The phone isn’t answering over USB. Unplug it, plug it back in, then refresh.',
};

export type UsbPhoneCardProps = {
  phone: UsbPhone;
};

export function UsbPhoneCard({ phone }: UsbPhoneCardProps) {
  const detail =
    phone.model && phone.model !== phone.name ? phone.model : STATE_LABELS[phone.state];
  return (
    <Card variant="outline" className="gap-1 px-5">
      <div className="flex items-center justify-between gap-2 font-semibold">
        <span className="flex min-w-0 items-center gap-2">
          <Icon icon={IconDeviceMobile} size="sm" />
          <span className="truncate">{phone.name}</span>
        </span>
        <Badge variant="secondary">USB</Badge>
      </div>
      <div className="text-muted-foreground text-sm">{detail}</div>
      <p className="text-muted-foreground mt-2 text-sm">{STATE_HINTS[phone.state]}</p>
    </Card>
  );
}
