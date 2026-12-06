import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';

import { NativeColorInput } from './NativeColorInput';

const meta = {
  title: 'Components/NativeColorInput',
  component: NativeColorInput,
  args: {
    'aria-label': 'Color',
    value: '#ff3b30',
    onChange: () => {},
    className: 'border-border size-8 rounded-md border bg-transparent',
  },
} satisfies Meta<typeof NativeColorInput>;

export default meta;
type Story = StoryObj<typeof meta>;

function ControlledColor(args: Story['args']) {
  const [color, setColor] = useState(args?.value ?? '#000000');
  return <NativeColorInput {...args} value={color} onChange={setColor} />;
}

export const Playground: Story = {
  render: (args) => <ControlledColor {...args} />,
};
