import { RadioCard, RadioCardGroup } from 'ui/components/RadioCardGroup';

import { formatBytes } from '@/utils/number.utils';
import { getSystemDisplayName } from '@/utils/systems';

import { StepHeader } from './StepHeader';
import { StepFooter } from './StepFooter';
import { setupStore } from '../model/setup-store';
import { bytesToCopy, type GamesChoice, type SetupSystem } from '../model/setup-plan';

const CHOICES: { value: GamesChoice; title: string; body: string }[] = [
  { value: 'all', title: 'All games', body: 'Every game for the systems you picked.' },
  { value: 'favorites', title: 'Favorites only', body: 'Just the games you starred.' },
  {
    value: 'later',
    title: 'Pick later',
    body: 'Set up the emulators now and install games from the library.',
  },
];

const isGamesChoice = (value: string): value is GamesChoice =>
  CHOICES.some((choice) => choice.value === value);

export type GamesStepProps = {
  deviceName: string;
  systems: SetupSystem[];
  choice: GamesChoice;
  freeBytes: number | null;
  onBack: () => void;
  onStart: () => void;
};

/** How many of the picked systems' games to copy onto this device. */
export function GamesStep({
  deviceName,
  systems,
  choice,
  freeBytes,
  onBack,
  onStart,
}: GamesStepProps) {
  const which = systems.length === 1 ? `${getSystemDisplayName(systems[0].system)} ` : '';
  const needed = bytesToCopy(systems, choice);
  const tooBig = freeBytes !== null && needed > freeBytes;
  const handleChange = (value: string) => {
    if (isGamesChoice(value)) setupStore.games = value;
  };
  const free = freeBytes === null ? '' : `${formatBytes(freeBytes)} free on this ${deviceName}. `;
  const summary = tooBig
    ? `${free}These games need ${formatBytes(needed)}. Pick fewer, or games stop copying once it's full.`
    : `${free}You can add or remove games any time.`;
  return (
    <>
      <StepHeader
        title={`Which ${which}games go on this ${deviceName}?`}
        description="Games play from this copy, even with the library drive unplugged."
        onBack={onBack}
      />
      <RadioCardGroup
        aria-label="Games to install"
        value={choice}
        onChange={handleChange}
        gridClassName="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        {CHOICES.map((option) => (
          <RadioCard key={option.value} value={option.value} className="items-start text-left">
            <span className="text-base font-semibold">{option.title}</span>
            <span className="text-muted-foreground text-sm">{option.body}</span>
            <span className="text-xl font-bold">
              {formatBytes(bytesToCopy(systems, option.value))}
            </span>
          </RadioCard>
        ))}
      </RadioCardGroup>
      <StepFooter summary={summary} actionLabel="Set up" onAction={onStart} />
    </>
  );
}
