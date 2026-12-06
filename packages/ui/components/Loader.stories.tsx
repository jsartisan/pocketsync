import type { Meta, StoryObj } from '@storybook/react-vite';

import { Loader } from './Loader';

const SIZES = [16, 24, 32, 48] as const;

const meta = {
  title: 'Components/Loader',
  component: Loader,
  args: { size: 24 },
  argTypes: {
    size: { control: { type: 'number', min: 8, max: 96, step: 4 } },
  },
} satisfies Meta<typeof Loader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-end gap-6">
      {SIZES.map((size) => (
        <div key={size} className="flex flex-col items-center gap-2">
          <Loader {...args} size={size} />
          <span className="text-muted-foreground text-xs">{size}px</span>
        </div>
      ))}
    </div>
  ),
};

export const InheritsColor: Story = {
  render: (args) => (
    <div className="flex items-center gap-6">
      <Loader {...args} className="text-primary" />
      <Loader {...args} className="text-muted-foreground" />
      <Loader {...args} className="text-destructive" />
    </div>
  ),
};

export const WorkspaceSwitch: Story = {
  render: () => (
    <div className="flex flex-col items-center gap-4">
      <Loader size={32} className="text-muted-foreground" />
      <p className="text-muted-foreground text-sm">
        Switching to Northwind Studio
      </p>
    </div>
  ),
};
