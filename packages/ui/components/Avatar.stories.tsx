import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconSparkles } from '@tabler/icons-react';

import { Icon } from './Icon';
import { Avatar } from './Avatar';

const SIZES = ['2xs', 'xs', 'sm', 'md', 'lg', 'xl'] as const;

const SRC = 'https://picsum.photos/seed/art-director/160/160';

const TEAM = [
  { name: 'Maya Okafor', src: 'https://picsum.photos/seed/maya/160/160' },
  { name: 'Jonas Lindqvist', src: 'https://picsum.photos/seed/jonas/160/160' },
  { name: 'Priya Raman' },
  { name: 'Studio' },
];

const meta = {
  title: 'Components/Avatar',
  component: Avatar,
  args: { name: 'Maya Okafor', src: SRC, size: 'md' },
  argTypes: {
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-end gap-3">
      {SIZES.map((size) => (
        <Avatar key={size} {...args} size={size} />
      ))}
    </div>
  ),
};

export const Initials: Story = {
  args: { src: undefined },
  render: (args) => (
    <div className="flex items-center gap-3">
      {TEAM.map((member) => (
        <Avatar key={member.name} {...args} name={member.name} />
      ))}
    </div>
  ),
};

export const BrokenImage: Story = {
  args: { src: 'https://picsum.photos/does-not-exist.png' },
};

export const CustomFallback: Story = {
  args: {
    src: undefined,
    name: undefined,
    'aria-label': 'Piccaso assistant',
    fallback: <Icon icon={IconSparkles} size="sm" />,
  },
};

export const TeamRow: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      {TEAM.map((member) => (
        <div key={member.name} className="flex items-center gap-2">
          <Avatar {...args} size="sm" name={member.name} src={member.src} />
          <span className="text-sm">{member.name}</span>
        </div>
      ))}
    </div>
  ),
};
