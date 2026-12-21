import { Icon } from 'ui/components/Icon';
import { IconPlus } from '@tabler/icons-react';
import { Button } from 'ui/components/Button';

import { pluralize } from '@/utils/string.utils';
import { formatBytes } from '@/utils/number.utils';
import { PageSection } from '@/shared/ui/PageSection';
import { thisDeviceName } from '@/shared/lib/this-device';
import { useSetupStatusQuery } from '@/entities/emulator/hooks/useSetupStatusQuery';

import { StepHeader } from './StepHeader';
import { MoreSystemTile } from './MoreSystemTile';
import { ReadySystemCard } from './ReadySystemCard';
import { setUpSystems } from '../model/setup-store';
import type { SetupSystem } from '../model/setup-plan';
import type { ReadySystem } from '../model/device-systems';

export type DeviceHomeProps = {
  ready: ReadySystem[];
  more: SetupSystem[];
};

/** This device once something is set up: the systems that play here, and the ones to add. */
export function DeviceHome({ ready, more }: DeviceHomeProps) {
  const status = useSetupStatusQuery();
  const deviceName = thisDeviceName();
  let games = 0;
  let bytes = 0;
  for (const system of ready) {
    games += system.gamesHere.length;
    bytes += system.bytesHere;
  }
  const free = status.data?.freeBytes;
  const summary = [
    `${ready.length} ${pluralize(ready.length, 'system')} ready`,
    `${games} ${pluralize(games, 'game')} (${formatBytes(bytes)})`,
    free == null ? null : `${formatBytes(free)} free`,
  ]
    .filter(Boolean)
    .join(' · ');
  const handleSetUpSeveral = () => setUpSystems(more.map((system) => system.system));

  return (
    <>
      <StepHeader title={`This ${deviceName}`} description={summary} />
      <PageSection title="Ready to play" description={`Games that play on this ${deviceName}.`}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {ready.map((system) => (
            <ReadySystemCard key={system.system} system={system} />
          ))}
        </div>
      </PageSection>
      {more.length > 0 ? (
        <PageSection
          title="More in your library"
          description={`Systems this ${deviceName} can play once Pokketsync sets them up.`}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((system) => (
              <MoreSystemTile key={system.system} system={system} />
            ))}
          </div>
          {more.length > 1 ? (
            <Button variant="outline" className="self-start" onPress={handleSetUpSeveral}>
              <Icon icon={IconPlus} size="sm" />
              Set up several
            </Button>
          ) : null}
        </PageSection>
      ) : null}
    </>
  );
}
