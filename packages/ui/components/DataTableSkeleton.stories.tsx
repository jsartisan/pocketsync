import type { Meta, StoryObj } from '@storybook/react-vite';

import { DataTableSkeleton } from './DataTableSkeleton';

const meta = {
  title: 'Components/DataTableSkeleton',
  component: DataTableSkeleton,
  parameters: { layout: 'padded' },
  args: { rows: 5, columns: 4, hasToolbar: true, hasHeader: true },
  argTypes: {
    rows: { control: { type: 'number', min: 1, max: 20 } },
    columns: { control: { type: 'number', min: 1, max: 8 } },
  },
} satisfies Meta<typeof DataTableSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutToolbar: Story = { args: { hasToolbar: false } };

export const RowsOnly: Story = {
  args: { hasToolbar: false, hasHeader: false, rows: 3 },
};

export const Wide: Story = { args: { columns: 6, rows: 8 } };
