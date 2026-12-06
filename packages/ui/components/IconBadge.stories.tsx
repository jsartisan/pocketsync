import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconPhoto } from '@tabler/icons-react';

import { IconBadge } from './IconBadge';
import { Icon, type IconProps } from './Icon';

const VARIANTS = ['subtle', 'primary', 'info', 'warning', 'outline'] as const;

const SIZES = ['xxs', 'xs', 'sm', 'default', 'lg'] as const;

const ICON_SIZE = {
  xxs: 'xxs',
  xs: 'xs',
  sm: 'sm',
  default: 'md',
  lg: 'lg',
} satisfies Record<(typeof SIZES)[number], IconProps['size']>;

const meta = {
  title: 'Components/IconBadge',
  component: IconBadge,
  args: { children: <Icon icon={IconPhoto} /> },
  argTypes: {
    children: { control: false },
    variant: { control: 'select', options: VARIANTS },
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof IconBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex items-start gap-6">
      {VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-col items-center gap-2">
          <IconBadge {...args} variant={variant} />
          <span className="text-muted-foreground text-xs">{variant}</span>
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-end gap-6">
      {SIZES.map((size) => (
        <div key={size} className="flex flex-col items-center gap-2">
          <IconBadge {...args} size={size}>
            <Icon icon={IconPhoto} size={ICON_SIZE[size]} />
          </IconBadge>
          <span className="text-muted-foreground text-xs">{size}</span>
        </div>
      ))}
    </div>
  ),
};

export const LeadingARow: Story = {
  render: (args) => (
    <div className="flex w-80 items-center gap-3">
      <IconBadge {...args} variant="info" />
      <div className="flex flex-col">
        <span className="text-sm font-medium">Spring Essentials</span>
        <span className="text-muted-foreground text-xs">
          48 images · updated 2 hours ago
        </span>
      </div>
    </div>
  ),
};
