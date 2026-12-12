import { Button } from 'ui/components/Button';

import type { SystemCode } from '@/types/system';

import { SystemTile } from './SystemTile';
import { StepHeader } from './StepHeader';
import { StepFooter } from './StepFooter';
import { defaultPicks, type SetupSystem } from '../model/setup-plan';
import { setupStore } from '../model/setup-store';

export type SystemsStepProps = {
  deviceName: string;
  systems: SetupSystem[];
  picked: readonly SystemCode[];
  onBack?: () => void;
};

/** Pick the systems to play. Pocketsync chooses the emulator for each one. */
export function SystemsStep({ deviceName, systems, picked, onBack }: SystemsStepProps) {
  const pickedSet = new Set(picked);
  let games = 0;
  for (const system of systems) {
    if (pickedSet.has(system.system)) games += system.games.length;
  }
  const setPicked = (next: SystemCode[]) => {
    setupStore.picked = next;
  };
  const handleAll = () => setPicked(defaultPicks(systems));
  const handleNone = () => setPicked([]);
  const handleNext = () => {
    setupStore.step = 'buttons';
  };
  const toggle = (system: SystemCode) => (isSelected: boolean) =>
    setPicked(isSelected ? [...picked, system] : picked.filter((code) => code !== system));

  return (
    <>
      <StepHeader
        title="What do you want to play?"
        description={`Pick systems, and Pocketsync installs what plays them on this ${deviceName}.`}
        onBack={onBack}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onPress={handleAll}>
              All
            </Button>
            <Button variant="outline" onPress={handleNone}>
              None
            </Button>
          </div>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {systems.map((system) => (
          <SystemTile
            key={system.system}
            system={system}
            isSelected={pickedSet.has(system.system)}
            onChange={toggle(system.system)}
          />
        ))}
      </div>
      <StepFooter
        summary={`${picked.length} ${picked.length === 1 ? 'system' : 'systems'} · ${games} games`}
        actionLabel="Next"
        isDisabled={picked.length === 0}
        onAction={handleNext}
      />
    </>
  );
}
