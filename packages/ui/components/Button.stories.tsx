import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconPlus } from '@tabler/icons-react';

import { Button } from './Button';

const VARIANTS = [
  'default',
  'destructive',
  'outline',
  'secondary',
  'ghost',
  'link',
  'subtle',
  'input',
  'success',
  'vanilla',
  'dotted',
] as const;

const SIZES = ['xs', 'sm', 'default', 'lg'] as const;
const ICON_SIZES = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const;

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Button' },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    size: { control: 'select', options: [...SIZES, ...ICON_SIZES] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      {VARIANTS.map((variant) => (
        <Button key={variant} {...args} variant={variant}>
          {variant}
        </Button>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      {SIZES.map((size) => (
        <Button key={size} {...args} size={size}>
          {size}
        </Button>
      ))}
      {ICON_SIZES.map((size) => (
        <Button key={size} {...args} size={size} aria-label="Add">
          <IconPlus />
        </Button>
      ))}
    </div>
  ),
};

export const WithIcon: Story = {
  render: (args) => (
    <Button {...args}>
      <IconPlus />
      Add item
    </Button>
  ),
};

export const Glass: Story = {
  args: { variant: 'glass', children: 'Open' },
  decorators: [
    (Story) => (
      <div className="grid size-48 place-items-center rounded-lg bg-[url(https://picsum.photos/seed/glass/480/480)] bg-cover">
        <Story />
      </div>
    ),
  ],
};

export const Pending: Story = { args: { isPending: true } };

export const Disabled: Story = { args: { isDisabled: true } };
