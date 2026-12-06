import type { Meta, StoryObj } from '@storybook/react-vite';

import { Switch } from './Switch';

const meta = {
  title: 'Components/Switch',
  component: Switch,
  args: { children: 'Upscale to 4K' },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Selected: Story = { args: { defaultSelected: true } };

export const Disabled: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      <Switch {...args} isDisabled />
      <Switch {...args} isDisabled defaultSelected />
    </div>
  ),
};

export const WithoutLabel: Story = {
  args: { children: undefined, 'aria-label': 'Upscale to 4K' },
};
