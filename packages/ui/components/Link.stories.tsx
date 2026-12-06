import type { Meta, StoryObj } from '@storybook/react-vite';

import { Link } from './Link';

const VARIANTS = ['default', 'vanilla', 'subtle', 'transparent'] as const;

const meta = {
  title: 'Components/Link',
  component: Link,
  args: { to: '/', children: 'View executions' },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
  },
} satisfies Meta<typeof Link>;

export default meta;
type Story = StoryObj<typeof Link>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex items-center gap-4">
      {VARIANTS.map((variant) => (
        <Link key={variant} {...args} variant={variant}>
          {variant}
        </Link>
      ))}
    </div>
  ),
};

export const Disabled: Story = { args: { isDisabled: true } };
