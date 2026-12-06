import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconLock } from '@tabler/icons-react';

import { Icon } from './Icon';
import { Input } from './Input';
import { Label } from './Label';

const meta = {
  title: 'Components/Label',
  component: Label,
  args: { children: 'Campaign name' },
} satisfies Meta<typeof Label>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithIcon: Story = {
  render: (args) => (
    <Label {...args}>
      <Icon icon={IconLock} size="sm" />
      Brand guidelines
    </Label>
  ),
};

export const WithInput: Story = {
  render: (args) => (
    <div className="flex w-72 flex-col gap-2">
      <Label {...args} htmlFor="campaign-name" />
      <Input id="campaign-name" placeholder="Spring campaign" />
    </div>
  ),
};
