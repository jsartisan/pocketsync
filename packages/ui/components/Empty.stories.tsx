import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconUsers } from '@tabler/icons-react';

import { Icon } from './Icon';
import { Button } from './Button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './Empty';

const meta = {
  title: 'Components/Empty',
  component: Empty,
} satisfies Meta<typeof Empty>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TitleOnly: Story = {
  render: () => (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={IconUsers} size="lg" />
        </EmptyMedia>
        <EmptyTitle>No team members</EmptyTitle>
      </EmptyHeader>
    </Empty>
  ),
};

export const WithAction: Story = {
  render: () => (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={IconUsers} size="lg" />
        </EmptyMedia>
        <EmptyTitle>No team members</EmptyTitle>
        <EmptyDescription>
          Invite someone to start working together.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button>Add member</Button>
      </EmptyContent>
    </Empty>
  ),
};
