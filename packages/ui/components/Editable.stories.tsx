import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { IconCheck, IconPhoto, IconX } from '@tabler/icons-react';

import { Icon } from './Icon';
import { toast } from './Toast';
import { buttonVariants } from './Button';
import {
  Editable,
  EditableCancel,
  EditableInput,
  EditablePreview,
  EditableSubmit,
} from './Editable';

const INPUT_SIZES = ['sm', 'default', 'lg'] as const;
const INPUT_VARIANTS = ['default', 'subtle'] as const;

const meta = {
  title: 'Components/Editable',
  component: Editable,
  args: {
    defaultValue: 'Linen dress — summer lookbook',
    placeholder: 'Untitled skill',
    inputSize: 'default',
    inputVariant: 'default',
    autosize: true,
    disabled: false,
    readOnly: false,
  },
  argTypes: {
    inputSize: { control: 'select', options: INPUT_SIZES },
    inputVariant: { control: 'select', options: INPUT_VARIANTS },
  },
  render: (args) => (
    <Editable {...args}>
      <EditablePreview />
      <EditableInput />
    </Editable>
  ),
} satisfies Meta<typeof Editable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function SkillName() {
  const [name, setName] = useState('Ghost mannequin packshots');

  return (
    <Editable
      value={name}
      placeholder={name}
      inputSize="sm"
      onSubmit={(value) => {
        const trimmed = value.trim();
        if (!trimmed || trimmed === name) return;
        setName(trimmed);
        toast.success(`Renamed to “${trimmed}”`);
      }}
    >
      <EditablePreview className="text-lg font-semibold" />
      <EditableInput className="text-lg font-semibold" />
    </Editable>
  );
}

export const PageTitle: Story = { render: () => <SkillName /> };

export const LayerName: Story = {
  args: {
    defaultValue: 'Product cutout',
    inputSize: 'sm',
    inputVariant: 'subtle',
    autosize: false,
    className: 'min-w-0 flex-1',
  },
  render: (args) => (
    <div className="flex w-56 items-center gap-2">
      <Icon icon={IconPhoto} size="sm" className="text-muted-foreground" />
      <Editable {...args}>
        <EditablePreview className="truncate text-sm font-semibold" />
        <EditableInput className="text-sm font-semibold shadow-none!" />
      </Editable>
    </div>
  ),
};

export const WithSubmitAndCancel: Story = {
  args: { defaultEditing: true, className: 'gap-1' },
  render: (args) => (
    <Editable {...args}>
      <EditablePreview />
      <EditableInput />
      <EditableSubmit
        aria-label="Save name"
        className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
      >
        <Icon icon={IconCheck} size="sm" />
      </EditableSubmit>
      <EditableCancel
        aria-label="Discard changes"
        className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
      >
        <Icon icon={IconX} size="sm" />
      </EditableCancel>
    </Editable>
  ),
};

export const EmptyPlaceholder: Story = {
  args: { defaultValue: '', placeholder: 'Name this brief' },
};

export const ReadOnly: Story = { args: { readOnly: true } };

export const Disabled: Story = { args: { disabled: true } };
