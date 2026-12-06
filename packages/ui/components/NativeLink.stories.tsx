import type { Meta, StoryObj } from '@storybook/react-vite';

import { NativeLink } from './NativeLink';

const VARIANTS = ['default', 'vanilla', 'subtle', 'transparent'] as const;

const meta = {
  title: 'Components/NativeLink',
  component: NativeLink,
  args: {
    href: 'https://picsum.photos',
    target: '_blank',
    rel: 'noreferrer',
    children: 'Read the API docs',
  },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
  },
} satisfies Meta<typeof NativeLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex items-center gap-4">
      {VARIANTS.map((variant) => (
        <NativeLink key={variant} {...args} variant={variant}>
          {variant}
        </NativeLink>
      ))}
    </div>
  ),
};

export const InlineInText: Story = {
  render: (args) => (
    <div className="text-muted-foreground w-80 text-sm">
      Credits are billed per output image. See{' '}
      <NativeLink {...args}>how credits are counted</NativeLink> before running
      a large batch.
    </div>
  ),
};
