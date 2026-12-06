import type { Meta, StoryObj } from '@storybook/react-vite';

import { TextField } from 'react-aria-components';

import { Input } from './Input';
import { Label } from './Label';
import { Description } from './Description';

const meta = {
  title: 'Components/Description',
  component: Description,
  args: { children: 'Shown to everyone in the workspace.' },
} satisfies Meta<typeof Description>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const UnderInput: Story = {
  render: (args) => (
    <TextField className="flex w-72 flex-col gap-2">
      <Label>Campaign name</Label>
      <Input placeholder="Spring campaign" />
      <Description {...args} />
    </TextField>
  ),
};
