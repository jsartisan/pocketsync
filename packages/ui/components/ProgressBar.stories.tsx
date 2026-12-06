import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProgressBar } from './ProgressBar';

const meta = {
  title: 'Components/ProgressBar',
  component: ProgressBar,
  args: { label: 'Uploading images', value: 42 },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
  },
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CustomValueLabel: Story = {
  args: {
    label: 'Generating campaign',
    value: 12,
    maxValue: 28,
    valueLabel: '12 of 28 images',
  },
};

export const Indeterminate: Story = {
  args: { label: 'Preparing export', value: undefined, isIndeterminate: true },
};

export const Complete: Story = {
  args: { label: 'Upload complete', value: 100 },
};

export const WithoutLabel: Story = {
  args: { label: undefined, value: 68, 'aria-label': 'Credits used' },
};
