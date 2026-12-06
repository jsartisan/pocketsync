import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconExternalLink } from '@tabler/icons-react';

import { NativeLinkButton } from './NativeButtonLink';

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
  title: 'Components/NativeButtonLink',
  component: NativeLinkButton,
  args: {
    href: 'https://picsum.photos',
    target: '_blank',
    rel: 'noreferrer',
    children: 'Open the docs',
  },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof NativeLinkButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      {VARIANTS.map((variant) => (
        <NativeLinkButton key={variant} {...args} variant={variant}>
          {variant}
        </NativeLinkButton>
      ))}
    </div>
  ),
};

export const WithIcon: Story = {
  render: (args) => (
    <NativeLinkButton {...args} variant="outline">
      Billing portal
      <IconExternalLink />
    </NativeLinkButton>
  ),
};

export const Disabled: Story = { args: { isDisabled: true } };
