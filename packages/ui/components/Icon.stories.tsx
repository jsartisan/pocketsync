import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  IconCoins,
  IconFolder,
  IconPhoto,
  IconSparkles,
  IconUpload,
  IconWand,
} from '@tabler/icons-react';

import { Icon } from './Icon';

const SIZES = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl'] as const;

const ICONS = [
  { icon: IconSparkles, label: 'Generate' },
  { icon: IconPhoto, label: 'Image' },
  { icon: IconUpload, label: 'Upload' },
  { icon: IconWand, label: 'Skill' },
  { icon: IconFolder, label: 'Campaign' },
  { icon: IconCoins, label: 'Credits' },
];

const meta = {
  title: 'Components/Icon',
  component: Icon,
  args: { icon: IconSparkles },
  argTypes: {
    icon: { control: false },
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { size: 'md' } };

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-end gap-6">
      {SIZES.map((size) => (
        <div key={size} className="flex flex-col items-center gap-2">
          <Icon {...args} size={size} />
          <span className="text-muted-foreground text-xs">{size}</span>
        </div>
      ))}
    </div>
  ),
};

export const Gallery: Story = {
  render: (args) => (
    <div className="flex items-start gap-6">
      {ICONS.map(({ icon, label }) => (
        <div key={label} className="flex flex-col items-center gap-2">
          <Icon {...args} icon={icon} />
          <span className="text-muted-foreground text-xs">{label}</span>
        </div>
      ))}
    </div>
  ),
};

export const InheritsColor: Story = {
  render: (args) => (
    <div className="flex items-center gap-4">
      <Icon {...args} className="text-primary" />
      <Icon {...args} className="text-muted-foreground" />
      <Icon {...args} className="text-destructive" />
      <Icon {...args} className="text-success" />
    </div>
  ),
};
