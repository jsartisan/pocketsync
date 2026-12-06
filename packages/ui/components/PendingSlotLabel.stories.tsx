import type { Meta, StoryObj } from '@storybook/react-vite';

import { Skeleton } from './Skeleton';
import { PendingSlotLabel } from './PendingSlotLabel';

const SLOTS = ['front', 'side', 'back', 'detail'] as const;

const meta = {
  title: 'Components/PendingSlotLabel',
  component: PendingSlotLabel,
} satisfies Meta<typeof PendingSlotLabel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { completing: false } };

export const Completing: Story = { args: { completing: true } };

export const UnderPendingSlots: Story = {
  render: (args) => (
    <div className="flex gap-3">
      {SLOTS.map((slot) => (
        <div key={slot} className="flex flex-col items-center gap-2">
          <Skeleton className="size-28 rounded-lg" />
          <PendingSlotLabel {...args} />
        </div>
      ))}
    </div>
  ),
};
