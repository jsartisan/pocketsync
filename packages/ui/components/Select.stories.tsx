import type { Meta, StoryObj } from '@storybook/react-vite';

import { Select, SelectItem } from './Select';

const RATIOS = ['1:1', '4:5', '16:9', '9:16'];

const meta = {
  title: 'Components/Select',
  component: Select,
  args: {
    label: 'Aspect ratio',
    placeholder: 'Pick a ratio',
    children: RATIOS.map((ratio) => (
      <SelectItem key={ratio} id={ratio}>
        {ratio}
      </SelectItem>
    )),
  },
  decorators: [
    (Story) => (
      <div className="w-56">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Preselected: Story = { args: { defaultSelectedKey: '4:5' } };

export const Disabled: Story = { args: { isDisabled: true } };
