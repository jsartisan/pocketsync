import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconDownload, IconTrash, IconWand } from '@tabler/icons-react';

import { Kbd } from './Kbd';
import { Button } from './Button';
import { Tooltip, TooltipTrigger } from './Tooltip';

const PLACEMENTS = ['top', 'bottom', 'left', 'right'] as const;

const meta = {
  title: 'Components/Tooltip',
  component: Tooltip,
  argTypes: {
    placement: { control: 'select', options: PLACEMENTS },
  },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof Tooltip>;

export const Playground: Story = {
  args: { placement: 'top', children: 'Download all outputs' },
  render: (args) => (
    <TooltipTrigger>
      <Button variant="outline" size="icon" aria-label="Download">
        <IconDownload />
      </Button>
      <Tooltip {...args} />
    </TooltipTrigger>
  ),
};

export const Placements: Story = {
  render: () => (
    <div className="flex gap-3">
      {PLACEMENTS.map((placement) => (
        <TooltipTrigger key={placement}>
          <Button variant="outline">{placement}</Button>
          <Tooltip placement={placement}>Opens on the {placement}</Tooltip>
        </TooltipTrigger>
      ))}
    </div>
  ),
};

export const WithShortcut: Story = {
  render: () => (
    <TooltipTrigger>
      <Button size="icon" aria-label="Run skill">
        <IconWand />
      </Button>
      <Tooltip>
        <span className="flex items-center gap-2">
          Run skill
          <Kbd size="sm">⌘↵</Kbd>
        </span>
      </Tooltip>
    </TooltipTrigger>
  ),
};

export const Delayed: Story = {
  render: () => (
    <TooltipTrigger delay={700}>
      <Button variant="ghost" size="icon" aria-label="Delete execution">
        <IconTrash />
      </Button>
      <Tooltip>Delete execution</Tooltip>
    </TooltipTrigger>
  ),
};
