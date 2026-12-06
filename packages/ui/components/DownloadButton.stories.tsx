import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconFileZip } from '@tabler/icons-react';

import { DownloadButton } from './DownloadButton';

const VARIANTS = [
  'default',
  'destructive',
  'outline',
  'secondary',
  'ghost',
  'link',
  'subtle',
  'input',
  'success',
  'vanilla',
  'dotted',
] as const;

const SIZES = [
  'xs',
  'sm',
  'default',
  'lg',
  'icon-xs',
  'icon-sm',
  'icon',
  'icon-lg',
] as const;

const meta = {
  title: 'Components/DownloadButton',
  component: DownloadButton,
  args: {
    url: 'https://picsum.photos/seed/output/1024/1024',
    filename: 'product-on-white.jpg',
    'aria-label': 'Download image',
  },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    size: { control: 'select', options: SIZES },
  },
} satisfies Meta<typeof DownloadButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithLabel: Story = {
  args: { label: 'Download', size: 'sm', 'aria-label': undefined },
};

export const CustomChildren: Story = {
  args: { size: 'sm', variant: 'secondary', 'aria-label': undefined },
  render: (args) => (
    <DownloadButton {...args}>
      <IconFileZip />
      Download all 12 outputs
    </DownloadButton>
  ),
};

export const OnAnImage: Story = {
  render: (args) => (
    <div className="relative w-64">
      <img
        src="https://picsum.photos/seed/output/512/512"
        alt="Generated output"
        className="aspect-square w-full rounded-lg object-cover"
      />
      <DownloadButton {...args} className="absolute top-2 right-2" />
    </div>
  ),
};

export const Disabled: Story = { args: { isDisabled: true } };
