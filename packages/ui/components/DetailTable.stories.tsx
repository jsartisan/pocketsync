import type { Meta, StoryObj } from '@storybook/react-vite';

import { Badge } from './Badge';
import { DetailTable } from './DetailTable';

const meta = {
  title: 'Components/DetailTable',
  component: DetailTable,
  args: {
    title: 'Execution',
    rows: [
      { label: 'ID', value: 'exec_01J8ZK4M2Q' },
      { label: 'Skill', value: 'Product on white' },
      { label: 'Started', value: '2026-09-18 14:02:11' },
      { label: 'Duration', value: '38.4s' },
      { label: 'Credits', value: '16' },
    ],
  },
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DetailTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Untitled: Story = { args: { title: undefined } };

export const RichValues: Story = {
  args: {
    title: 'Team member',
    rows: [
      { label: 'Email', value: 'maya.chen@example.com' },
      { label: 'Role', value: <Badge variant="secondary">Admin</Badge> },
      { label: 'Status', value: <Badge variant="success">Active</Badge> },
      {
        label: 'Last prompt',
        value:
          'Matte ceramic mug on a linen tablecloth, soft morning window light, shallow depth of field',
      },
    ],
  },
};

export const NoRows: Story = {
  args: { rows: [] },
  render: (args) => (
    <div className="text-muted-foreground text-sm">
      <DetailTable {...args} />
      With no rows the table renders nothing.
    </div>
  ),
};
