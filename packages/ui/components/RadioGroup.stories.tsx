import type { Meta, StoryObj } from '@storybook/react-vite';

import { Radio, RadioGroup } from './RadioGroup';

const ORIENTATIONS = ['vertical', 'horizontal'] as const;

const meta = {
  title: 'Components/RadioGroup',
  component: RadioGroup,
  args: {
    label: 'Who can view this campaign',
    defaultValue: 'team',
    children: (
      <>
        <Radio value="private">Only me</Radio>
        <Radio value="team">My team</Radio>
        <Radio value="workspace">Everyone in the workspace</Radio>
      </>
    ),
  },
  argTypes: {
    orientation: { control: 'select', options: ORIENTATIONS },
    children: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithDescription: Story = {
  args: { description: 'You can change this later from the share menu.' },
};

export const Horizontal: Story = {
  args: { orientation: 'horizontal', label: 'Visibility' },
};

export const Invalid: Story = {
  args: {
    defaultValue: undefined,
    isInvalid: true,
    errorMessage: 'Choose who can view this campaign.',
  },
};

export const DisabledOption: Story = {
  args: {
    children: (
      <>
        <Radio value="private">Only me</Radio>
        <Radio value="team">My team</Radio>
        <Radio value="workspace" isDisabled>
          Everyone in the workspace
        </Radio>
      </>
    ),
  },
};

export const Disabled: Story = { args: { isDisabled: true } };
