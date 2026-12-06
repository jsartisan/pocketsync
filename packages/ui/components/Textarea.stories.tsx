import type { Meta, StoryObj } from '@storybook/react-vite';

import { Textarea } from './Textarea';

const VARIANTS = ['default', 'subtle'] as const;

const meta = {
  title: 'Components/Textarea',
  component: Textarea,
  args: {
    placeholder: 'Describe the scene, lighting and mood…',
    'aria-label': 'Prompt',
  },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      {VARIANTS.map((variant) => (
        <Textarea
          key={variant}
          {...args}
          variant={variant}
          placeholder={variant}
        />
      ))}
    </div>
  ),
};

export const AutoGrowing: Story = {
  args: {
    defaultValue:
      'A ceramic mug on a linen tablecloth, soft morning light from the left, shallow depth of field.\n\nKeep the logo facing the camera and leave negative space on the right for the headline.',
  },
};

export const Invalid: Story = {
  args: { 'aria-invalid': true, defaultValue: 'mug' },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    defaultValue: 'A ceramic mug on a linen tablecloth.',
  },
};
