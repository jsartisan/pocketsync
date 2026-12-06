import type { Meta, StoryObj } from '@storybook/react-vite';

import { TextField } from './TextField';

const meta = {
  title: 'Components/TextField',
  component: TextField,
  args: { label: 'Name', placeholder: 'Spring campaign' },
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithDescription: Story = {
  args: { description: 'Shown to everyone in the workspace.' },
};

export const Invalid: Story = {
  args: { isInvalid: true, errorMessage: 'A name is required.' },
};

export const Disabled: Story = {
  args: { isDisabled: true, defaultValue: 'Spring campaign' },
};
