import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconArrowRight } from '@tabler/icons-react';

import { LinkButton } from './LinkButton';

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

const meta = {
  title: 'Components/LinkButton',
  component: LinkButton,
  args: { to: '/', children: 'View executions' },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof LinkButton>;

export default meta;
type Story = StoryObj<typeof LinkButton>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      {VARIANTS.map((variant) => (
        <LinkButton key={variant} {...args} variant={variant}>
          {variant}
        </LinkButton>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      {SIZES.map((size) => (
        <LinkButton key={size} {...args} size={size}>
          {size}
        </LinkButton>
      ))}
    </div>
  ),
};

export const WithIcon: Story = {
  render: (args) => (
    <LinkButton {...args} variant="outline">
      Open skill
      <IconArrowRight />
    </LinkButton>
  ),
};

export const Disabled: Story = { args: { isDisabled: true } };
