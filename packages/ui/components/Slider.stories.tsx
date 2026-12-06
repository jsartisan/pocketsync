import type { Meta, StoryObj } from '@storybook/react-vite';

import { Slider } from './Slider';

const LABEL_POSITIONS = ['top', 'side'] as const;
const ORIENTATIONS = ['horizontal', 'vertical'] as const;

const meta = {
  title: 'Components/Slider',
  component: Slider,
  args: { label: 'Reference strength', defaultValue: 60 },
  argTypes: {
    labelPosition: { control: 'select', options: LABEL_POSITIONS },
    orientation: { control: 'select', options: ORIENTATIONS },
  },
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Range: Story = {
  args: {
    label: 'Clip length',
    defaultValue: [2, 8],
    minValue: 0,
    maxValue: 12,
    thumbLabels: ['Start', 'End'],
    formatOptions: { style: 'unit', unit: 'second' },
  },
};

export const Formatted: Story = {
  args: {
    label: 'Opacity',
    defaultValue: 0.8,
    minValue: 0,
    maxValue: 1,
    step: 0.01,
    formatOptions: { style: 'percent' },
  },
};

export const SideLabel: Story = {
  render: (args) => (
    <div className="flex flex-col gap-1">
      <Slider {...args} labelPosition="side" label="Strength" />
      <Slider
        {...args}
        labelPosition="side"
        label="Vibrance"
        minValue={-100}
        maxValue={100}
        defaultValue={20}
      />
    </div>
  ),
};

export const TrackBackground: Story = {
  args: {
    label: 'Cyan – Red',
    labelPosition: 'side',
    minValue: -100,
    maxValue: 100,
    defaultValue: 0,
    trackBackground: 'linear-gradient(to right, cyan, gray, red)',
  },
};

export const Vertical: Story = {
  args: { orientation: 'vertical' },
};

export const Disabled: Story = { args: { isDisabled: true } };

export const Bar: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <Slider
        variant="bar"
        label="Brightness"
        defaultValue={50}
        minValue={10}
        maxValue={100}
        step={10}
        renderValue={(value) => `${value}%`}
      />
      <Slider
        variant="bar"
        label="Tilt"
        defaultValue={0}
        minValue={-30}
        maxValue={60}
        step={30}
        renderValue={(value) => `${value}°`}
      />
      <Slider
        variant="bar"
        label="Rotation"
        defaultValue={0}
        minValue={0}
        maxValue={315}
        step={45}
        isDisabled
        renderValue={() => 'All angles'}
      />
    </div>
  ),
};
