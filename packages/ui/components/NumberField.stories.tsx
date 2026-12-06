import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { IconAngle } from '@tabler/icons-react';

import { Icon } from './Icon';
import { NumberField } from './NumberField';

const VARIANTS = ['default', 'inline'] as const;
const ORIENTATIONS = ['vertical', 'horizontal', 'responsive'] as const;

const meta = {
  title: 'Components/NumberField',
  component: NumberField,
  args: { label: 'Images per run', defaultValue: 4, minValue: 1, maxValue: 8 },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    orientation: { control: 'select', options: ORIENTATIONS },
    prefix: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof NumberField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithDescription: Story = {
  args: { description: 'Each image costs one credit. Up to 8 per run.' },
};

export const Percent: Story = {
  args: {
    label: 'Reference strength',
    defaultValue: 0.6,
    minValue: 0,
    maxValue: 1,
    step: 0.05,
    formatOptions: { style: 'percent' },
  },
};

export const Horizontal: Story = { args: { orientation: 'horizontal' } };

function CanvasSizeFields() {
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1350);
  const [rotation, setRotation] = useState(0);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <NumberField
          variant="inline"
          label="W"
          minValue={1}
          value={width}
          onChange={setWidth}
        />
        <NumberField
          variant="inline"
          label="H"
          minValue={1}
          value={height}
          onChange={setHeight}
        />
      </div>
      <NumberField
        variant="inline"
        label="Rotation"
        prefix={<Icon icon={IconAngle} size="xs" />}
        minValue={-180}
        maxValue={180}
        value={rotation}
        onChange={setRotation}
      />
    </div>
  );
}

export const Inline: Story = {
  render: () => <CanvasSizeFields />,
  decorators: [
    (Story) => (
      <div className="w-56">
        <Story />
      </div>
    ),
  ],
};

export const Invalid: Story = {
  args: {
    isInvalid: true,
    errorMessage: 'Your plan allows up to 8 images per run.',
  },
};

export const Disabled: Story = { args: { isDisabled: true } };
