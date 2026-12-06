import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconLock, IconStar } from '@tabler/icons-react';

import { ToggleButton } from './ToggleButton';

const SIZES = ['xs', 'sm', 'default', 'lg'] as const;
const ICON_SIZES = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const;

const meta = {
  title: 'Components/ToggleButton',
  component: ToggleButton,
  args: { children: 'Lock aspect ratio' },
  argTypes: {
    size: { control: 'select', options: [...SIZES, ...ICON_SIZES] },
  },
} satisfies Meta<typeof ToggleButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Selected: Story = { args: { defaultSelected: true } };

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      {SIZES.map((size) => (
        <ToggleButton key={size} {...args} size={size}>
          {size}
        </ToggleButton>
      ))}
      {ICON_SIZES.map((size) => (
        <ToggleButton key={size} {...args} size={size} aria-label="Favorite">
          <IconStar />
        </ToggleButton>
      ))}
    </div>
  ),
};

export const WithIcon: Story = {
  render: (args) => (
    <ToggleButton {...args}>
      <IconLock />
      Lock aspect ratio
    </ToggleButton>
  ),
};

export const Disabled: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      <ToggleButton {...args} isDisabled />
      <ToggleButton {...args} isDisabled defaultSelected />
    </div>
  ),
};
