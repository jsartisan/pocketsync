import type { Meta, StoryObj } from '@storybook/react-vite';

import { Input } from './Input';

const VARIANTS = ['default', 'subtle'] as const;
const SIZES = ['sm', 'default', 'lg'] as const;

const meta = {
  title: 'Components/Input',
  component: Input,
  args: { placeholder: 'Spring campaign', 'aria-label': 'Campaign name' },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    inputSize: { control: 'select', options: SIZES },
  },
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      {VARIANTS.map((variant) => (
        <Input
          key={variant}
          {...args}
          variant={variant}
          placeholder={variant}
        />
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      {SIZES.map((size) => (
        <Input key={size} {...args} inputSize={size} placeholder={size} />
      ))}
    </div>
  ),
};

export const Invalid: Story = {
  args: { 'aria-invalid': true, defaultValue: 'spring campaign!!' },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'Spring campaign' },
};
