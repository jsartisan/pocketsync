import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconArrowDown, IconArrowUp, IconSearch } from '@tabler/icons-react';

import { Icon } from './Icon';
import { Button } from './Button';
import { Kbd, KbdGroup } from './Kbd';
import { Tooltip, TooltipTrigger } from './Tooltip';

const SIZES = ['default', 'sm'] as const;

const meta = {
  title: 'Components/Kbd',
  component: Kbd,
  args: { children: '⌘K' },
  argTypes: {
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof Kbd>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      {SIZES.map((size) => (
        <Kbd key={size} {...args} size={size} />
      ))}
    </div>
  ),
};

export const Group: Story = {
  render: (args) => (
    <div className="text-muted-foreground flex items-center gap-2 text-sm">
      Run skill
      <KbdGroup>
        <Kbd {...args}>⌘</Kbd>
        <Kbd {...args}>↵</Kbd>
      </KbdGroup>
    </div>
  ),
};

export const WithIcon: Story = {
  render: (args) => (
    <div className="text-muted-foreground flex items-center gap-2 text-sm">
      <KbdGroup>
        <Kbd {...args}>
          <Icon icon={IconArrowUp} size="xxs" />
        </Kbd>
        <Kbd {...args}>
          <Icon icon={IconArrowDown} size="xxs" />
        </Kbd>
      </KbdGroup>
      to browse uploads
    </div>
  ),
};

export const InTooltip: Story = {
  render: (args) => (
    <TooltipTrigger defaultOpen>
      <Button variant="outline" size="icon" aria-label="Search campaigns">
        <IconSearch />
      </Button>
      <Tooltip>
        <span className="flex items-center gap-2">
          Search campaigns
          <Kbd {...args} />
        </span>
      </Tooltip>
    </TooltipTrigger>
  ),
};
