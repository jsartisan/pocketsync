import type { Meta, StoryObj } from '@storybook/react-vite';

import { LabelWithDots } from './LabelWithDots';

const meta = {
  title: 'Components/LabelWithDots',
  component: LabelWithDots,
  args: { label: 'Uploading' },
} satisfies Meta<typeof LabelWithDots>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  decorators: [
    (Story) => (
      <div className="rounded-lg bg-neutral-900 px-6 py-4">
        <Story />
      </div>
    ),
  ],
};

export const OverImage: Story = {
  render: (args) => (
    <div className="relative size-48 overflow-hidden rounded-lg">
      <img
        src="https://picsum.photos/seed/upload/480/480"
        alt="Product shot being uploaded"
        className="size-full object-cover"
      />
      <div className="absolute inset-0 flex items-center justify-center bg-black/50">
        <LabelWithDots {...args} />
      </div>
    </div>
  ),
};

export const OnLightSurface: Story = {
  args: { label: 'Processing', className: 'text-foreground' },
};
