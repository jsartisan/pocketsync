import type { Meta, StoryObj } from '@storybook/react-vite';

import { Checkbox, CheckboxGroup } from './Checkbox';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  args: { children: 'Remove background' },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Selected: Story = { args: { defaultSelected: true } };

export const Indeterminate: Story = {
  args: { isIndeterminate: true, children: 'All aspect ratios' },
};

export const Invalid: Story = {
  args: { isInvalid: true, children: 'I have the rights to these images' },
};

export const Disabled: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      <Checkbox {...args} isDisabled />
      <Checkbox {...args} isDisabled defaultSelected />
    </div>
  ),
};

export const Group: Story = {
  render: () => (
    <CheckboxGroup
      label="Aspect ratios"
      description="One image is generated per ratio."
      defaultValue={['1:1', '4:5']}
    >
      <Checkbox value="1:1">1:1 — Square</Checkbox>
      <Checkbox value="4:5">4:5 — Portrait</Checkbox>
      <Checkbox value="16:9">16:9 — Landscape</Checkbox>
      <Checkbox value="9:16">9:16 — Story</Checkbox>
    </CheckboxGroup>
  ),
};

export const GroupInvalid: Story = {
  render: () => (
    <CheckboxGroup
      label="Aspect ratios"
      isInvalid
      errorMessage="Pick at least one aspect ratio."
    >
      <Checkbox value="1:1">1:1 — Square</Checkbox>
      <Checkbox value="4:5">4:5 — Portrait</Checkbox>
      <Checkbox value="16:9">16:9 — Landscape</Checkbox>
    </CheckboxGroup>
  ),
};
