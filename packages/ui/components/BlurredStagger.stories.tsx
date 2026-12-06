import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconRefresh } from '@tabler/icons-react';
import { useState, type ComponentProps } from 'react';

import { Button } from './Button';
import { BlurredStagger } from './BlurredStagger';

function ReplayableStagger(props: ComponentProps<typeof BlurredStagger>) {
  const [run, setRun] = useState(0);

  return (
    <div className="flex flex-col items-center gap-6">
      <BlurredStagger key={run} {...props} />
      <Button
        variant="outline"
        size="sm"
        onPress={() => setRun((value) => value + 1)}
      >
        <IconRefresh />
        Replay
      </Button>
    </div>
  );
}

const meta = {
  title: 'Components/BlurredStagger',
  component: BlurredStagger,
  args: {
    text: 'What are we creating today?',
    duration: 0.3,
    className: 'text-2xl font-semibold',
  },
  render: (args) => <ReplayableStagger {...args} />,
} satisfies Meta<typeof BlurredStagger>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Slow: Story = { args: { duration: 1.2 } };

export const MutedCaption: Story = {
  args: {
    text: 'Rendering 12 variations of your linen dress shoot',
    className: 'text-muted-foreground text-sm',
  },
};
