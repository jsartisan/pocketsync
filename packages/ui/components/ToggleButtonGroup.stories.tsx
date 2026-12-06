import type { Meta, StoryObj } from '@storybook/react-vite';

import {
  IconAlignCenter,
  IconAlignLeft,
  IconAlignRight,
  IconBold,
  IconItalic,
  IconUnderline,
} from '@tabler/icons-react';

import { ToggleButtonGroup, ToggleButtonGroupItem } from './ToggleButtonGroup';

const SIZES = ['xs', 'sm', 'default', 'lg'] as const;
const ICON_SIZES = ['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const;
const RATIOS = ['1:1', '4:5', '16:9', '9:16'];

const meta = {
  title: 'Components/ToggleButtonGroup',
  component: ToggleButtonGroup,
  args: {
    'aria-label': 'Aspect ratio',
    selectionMode: 'single',
    disallowEmptySelection: true,
    defaultSelectedKeys: ['4:5'],
    children: RATIOS.map((ratio) => (
      <ToggleButtonGroupItem key={ratio} id={ratio}>
        {ratio}
      </ToggleButtonGroupItem>
    )),
  },
  argTypes: {
    size: { control: 'select', options: [...SIZES, ...ICON_SIZES] },
    selectionMode: { control: 'select', options: ['single', 'multiple'] },
    children: { control: false },
  },
} satisfies Meta<typeof ToggleButtonGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Multiple: Story = {
  args: {
    'aria-label': 'Text style',
    size: 'icon',
    selectionMode: 'multiple',
    disallowEmptySelection: false,
    defaultSelectedKeys: ['bold'],
    children: (
      <>
        <ToggleButtonGroupItem id="bold" aria-label="Bold">
          <IconBold />
        </ToggleButtonGroupItem>
        <ToggleButtonGroupItem id="italic" aria-label="Italic">
          <IconItalic />
        </ToggleButtonGroupItem>
        <ToggleButtonGroupItem id="underline" aria-label="Underline">
          <IconUnderline />
        </ToggleButtonGroupItem>
      </>
    ),
  },
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col items-start gap-4">
      {SIZES.map((size) => (
        <ToggleButtonGroup key={size} {...args} size={size} />
      ))}
      {ICON_SIZES.map((size) => (
        <ToggleButtonGroup
          key={size}
          {...args}
          size={size}
          aria-label="Text alignment"
          defaultSelectedKeys={['left']}
        >
          <ToggleButtonGroupItem id="left" aria-label="Align left">
            <IconAlignLeft />
          </ToggleButtonGroupItem>
          <ToggleButtonGroupItem id="center" aria-label="Align center">
            <IconAlignCenter />
          </ToggleButtonGroupItem>
          <ToggleButtonGroupItem id="right" aria-label="Align right">
            <IconAlignRight />
          </ToggleButtonGroupItem>
        </ToggleButtonGroup>
      ))}
    </div>
  ),
};

export const DisabledItem: Story = {
  args: {
    children: RATIOS.map((ratio) => (
      <ToggleButtonGroupItem
        key={ratio}
        id={ratio}
        isDisabled={ratio === '9:16'}
      >
        {ratio}
      </ToggleButtonGroupItem>
    )),
  },
};

export const Disabled: Story = { args: { isDisabled: true } };
