import type { PortStatus } from '@/types/app';
import { useInstallPortMutation } from '@/entities/app/hooks/useInstallPortMutation';

import { PortCard } from './PortCard';

export type PortGridProps = {
  ports: PortStatus[];
};

/** Recompa ports as cards, two across when there is room. */
export function PortGrid({ ports }: PortGridProps) {
  const installPort = useInstallPortMutation();
  const busy = installPort.isPending;
  const handleInstall = (port: PortStatus) => installPort.mutate(port);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {ports.map((port) => (
        <PortCard
          key={port.id}
          port={port}
          installing={busy && installPort.variables?.id === port.id}
          disabled={busy}
          onInstall={handleInstall}
        />
      ))}
    </div>
  );
}
