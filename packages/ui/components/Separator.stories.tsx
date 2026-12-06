import type { Meta, StoryObj } from '@storybook/react-vite';

import { Separator } from './Separator';

const ORIENTATIONS = ['horizontal', 'vertical'] as const;

const meta = {
  title: 'Components/Separator',
  component: Separator,
  args: { orientation: 'horizontal' },
  argTypes: {
    orientation: { control: 'select', options: ORIENTATIONS },
  },
} satisfies Meta<typeof Separator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <div className="flex h-24 w-64 items-center justify-center">
      <Separator {...args} />
    </div>
  ),
};

export const Horizontal: Story = {
  render: () => (
    <div className="flex w-72 flex-col gap-3 text-sm">
      <div>
        <div className="font-medium">Product on white</div>
        <div className="text-muted-foreground">142 executions this month</div>
      </div>
      <Separator />
      <div className="text-muted-foreground">Last run 2 hours ago</div>
    </div>
  ),
};

export const Vertical: Story = {
  render: () => (
    <div className="flex h-5 items-center gap-3 text-sm">
      <span>Skills</span>
      <Separator orientation="vertical" />
      <span>Executions</span>
      <Separator orientation="vertical" />
      <span>Credits</span>
    </div>
  ),
};
