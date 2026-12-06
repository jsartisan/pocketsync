import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconBell, IconUser } from '@tabler/icons-react';

import { Icon } from './Icon';
import { IconBadge } from './IconBadge';
import { Indicator } from './Indicator';

const COLORS = [
  'amber',
  'blue',
  'cyan',
  'emerald',
  'rose',
  'violet',
  'primary',
  'destructive',
  'success',
  'muted',
] as const;

const POSITIONS = [
  'top-start',
  'top-center',
  'top-end',
  'middle-start',
  'middle-center',
  'middle-end',
  'bottom-start',
  'bottom-center',
  'bottom-end',
] as const;

const SIZES = ['xs', 'sm', 'default', 'lg'] as const;

const meta = {
  title: 'Components/Indicator',
  component: Indicator,
  args: {
    inline: true,
    children: (
      <IconBadge size="lg">
        <Icon icon={IconUser} />
      </IconBadge>
    ),
  },
  argTypes: {
    children: { control: false },
    color: { control: 'select', options: COLORS },
    position: { control: 'select', options: POSITIONS },
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof Indicator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: {
    color: 'primary',
    position: 'top-end',
    size: 'default',
    withBorder: false,
    processing: false,
    disabled: false,
  },
};

export const Colors: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-start gap-6">
      {COLORS.map((color) => (
        <div key={color} className="flex flex-col items-center gap-2">
          <Indicator {...args} color={color} />
          <span className="text-muted-foreground text-xs">{color}</span>
        </div>
      ))}
    </div>
  ),
};

export const Positions: Story = {
  render: (args) => (
    <div className="grid grid-cols-3 gap-8">
      {POSITIONS.map((position) => (
        <div key={position} className="flex flex-col items-center gap-2">
          <Indicator {...args} position={position} />
          <span className="text-muted-foreground text-xs">{position}</span>
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-start gap-6">
      {SIZES.map((size) => (
        <div key={size} className="flex flex-col items-center gap-2">
          <Indicator {...args} size={size} />
          <span className="text-muted-foreground text-xs">{size}</span>
        </div>
      ))}
    </div>
  ),
};

export const WithBorder: Story = {
  args: { color: 'success', position: 'bottom-end', withBorder: true },
};

export const Processing: Story = {
  args: {
    color: 'emerald',
    processing: true,
    children: (
      <IconBadge size="lg">
        <Icon icon={IconBell} />
      </IconBadge>
    ),
  },
};

export const StandaloneDot: Story = {
  render: (args) => (
    <div className="flex items-center gap-2 text-sm">
      <Indicator
        {...args}
        color="success"
        position="middle-center"
        size="sm"
        className="size-4"
      >
        {null}
      </Indicator>
      Execution running
    </div>
  ),
};
