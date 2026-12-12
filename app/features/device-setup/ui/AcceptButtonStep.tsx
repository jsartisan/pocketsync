import { Badge } from 'ui/components/Badge';
import { RadioCard, RadioCardGroup } from 'ui/components/RadioCardGroup';

import type { AcceptButton } from '@/types/emulator';

import { StepHeader } from './StepHeader';
import { StepFooter } from './StepFooter';
import { FaceButtons } from './FaceButtons';
import { setupStore } from '../model/setup-store';

export type AcceptButtonStepProps = {
  accept: AcceptButton;
};

const isAcceptButton = (value: string): value is AcceptButton =>
  value === 'south' || value === 'east';

/** Which face button confirms in ES-DE's menus. */
export function AcceptButtonStep({ accept }: AcceptButtonStepProps) {
  const handleChange = (value: string) => {
    if (isAcceptButton(value)) setupStore.acceptButton = value;
  };
  const handleBack = () => {
    setupStore.step = 'systems';
  };
  const handleNext = () => {
    setupStore.acceptButton = accept;
    setupStore.step = 'games';
  };
  return (
    <>
      <StepHeader
        title="Which button confirms?"
        description="ES-DE uses it to open games and pick menu items."
        onBack={handleBack}
      />
      <RadioCardGroup
        aria-label="Confirm button"
        value={accept}
        onChange={handleChange}
        gridClassName="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <RadioCard value="south" className="py-8">
          <FaceButtons accept="south" />
          <span className="text-base font-semibold">Bottom button</span>
          <span className="text-muted-foreground text-sm">Xbox and Steam Deck layout</span>
          <Badge variant="success">Recommended</Badge>
        </RadioCard>
        <RadioCard value="east" className="py-8">
          <FaceButtons accept="east" />
          <span className="text-base font-semibold">Right button</span>
          <span className="text-muted-foreground text-sm">Nintendo layout</span>
        </RadioCard>
      </RadioCardGroup>
      <StepFooter actionLabel="Next" onAction={handleNext} />
    </>
  );
}
