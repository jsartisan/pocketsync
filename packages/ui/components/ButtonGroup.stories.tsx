import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  IconChevronDown,
  IconCoins,
  IconMinus,
  IconPlus,
} from '@tabler/icons-react';

import { Button } from './Button';
import {
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
} from './ButtonGroup';

const ORIENTATIONS = ['horizontal', 'vertical'] as const;

const meta = {
  title: 'Components/ButtonGroup',
  component: ButtonGroup,
  args: { orientation: 'horizontal' },
  argTypes: {
    orientation: { control: 'select', options: ORIENTATIONS },
  },
} satisfies Meta<typeof ButtonGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <ButtonGroup {...args} aria-label="Execution filter">
      <Button variant="outline">All</Button>
      <Button variant="outline">Running</Button>
      <Button variant="outline">Failed</Button>
    </ButtonGroup>
  ),
};

export const Vertical: Story = {
  render: (args) => (
    <ButtonGroup {...args} orientation="vertical" aria-label="Output count">
      <Button variant="outline" size="icon" aria-label="More outputs">
        <IconPlus />
      </Button>
      <Button variant="outline" size="icon" aria-label="Fewer outputs">
        <IconMinus />
      </Button>
    </ButtonGroup>
  ),
};

export const SplitButton: Story = {
  render: (args) => (
    <ButtonGroup {...args} aria-label="Run skill">
      <Button variant="secondary">Run skill</Button>
      <ButtonGroupSeparator />
      <Button variant="secondary" size="icon" aria-label="Run options">
        <IconChevronDown />
      </Button>
    </ButtonGroup>
  ),
};

export const WithText: Story = {
  render: (args) => (
    <ButtonGroup {...args} aria-label="Credits">
      <ButtonGroupText>
        <IconCoins />
        1,200 credits
      </ButtonGroupText>
      <Button variant="outline">Buy more</Button>
    </ButtonGroup>
  ),
};

export const Nested: Story = {
  render: (args) => (
    <ButtonGroup {...args} aria-label="Execution actions">
      <ButtonGroup>
        <Button variant="outline">Retry</Button>
        <Button variant="outline">Duplicate</Button>
      </ButtonGroup>
      <ButtonGroup>
        <Button variant="outline">Archive</Button>
      </ButtonGroup>
    </ButtonGroup>
  ),
};
