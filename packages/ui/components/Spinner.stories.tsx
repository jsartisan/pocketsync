import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from './Button';
import { Spinner } from './Spinner';

const SIZES = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl'] as const;

const meta = {
  title: 'Components/Spinner',
  component: Spinner,
  argTypes: {
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof Spinner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { size: 'md' } };

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-end gap-6">
      {SIZES.map((size) => (
        <div key={size} className="flex flex-col items-center gap-2">
          <Spinner {...args} size={size} />
          <span className="text-muted-foreground text-xs">{size}</span>
        </div>
      ))}
    </div>
  ),
};

export const InlineWithText: Story = {
  render: () => (
    <div className="text-muted-foreground flex items-center gap-2 text-sm">
      <Spinner size="sm" />
      Checking credit balance
    </div>
  ),
};

export const InButton: Story = {
  render: () => (
    <Button variant="outline" isDisabled>
      <Spinner size="sm" />
      Uploading 24 images
    </Button>
  ),
};
