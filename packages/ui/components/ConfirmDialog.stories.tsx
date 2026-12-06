import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState, type ComponentProps } from 'react';

import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';

const VARIANTS = ['destructive', 'default'] as const;

const meta = {
  title: 'Components/ConfirmDialog',
  component: ConfirmDialog,
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
  },
} satisfies Meta<typeof ConfirmDialog>;

export default meta;
type Story = StoryObj<typeof ConfirmDialog>;

type DemoProps = Partial<ComponentProps<typeof ConfirmDialog>> & {
  triggerLabel?: string;
};

function ConfirmDialogDemo({
  title = 'Delete campaign?',
  triggerLabel = 'Delete campaign',
  ...props
}: DemoProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        variant={props.variant === 'default' ? 'default' : 'destructive'}
        onPress={() => setIsOpen(true)}
      >
        {triggerLabel}
      </Button>
      <ConfirmDialog
        {...props}
        title={title}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        onConfirm={() => setIsOpen(false)}
      />
    </>
  );
}

export const Playground: Story = {
  args: {
    title: 'Delete campaign?',
    description:
      'Summer Lookbook and its 48 generated images will be removed for everyone on the team.',
    confirmLabel: 'Delete',
    cancelLabel: 'Cancel',
    variant: 'destructive',
    isPending: false,
  },
  render: (args) => <ConfirmDialogDemo {...args} />,
};

export const Default: Story = {
  render: () => (
    <ConfirmDialogDemo
      variant="default"
      triggerLabel="Publish skill"
      title="Publish skill?"
      description="Product on Model will become available to every member of your organization."
      confirmLabel="Publish"
    />
  ),
};

export const Pending: Story = {
  render: () => (
    <ConfirmDialogDemo
      triggerLabel="Cancel execution"
      title="Cancel execution?"
      description="Images that already finished stay in your outputs."
      confirmLabel="Cancelling"
      cancelLabel="Keep running"
      isPending
    />
  ),
};

export const WithContent: Story = {
  render: () => (
    <ConfirmDialogDemo
      triggerLabel="Remove member"
      title="Remove team member?"
      description="They lose access to this workspace immediately."
      confirmLabel="Remove"
    >
      <ul className="text-muted-foreground list-disc pl-5 text-sm">
        <li>12 skills they own move to you</li>
        <li>Their executions stay in the campaign history</li>
      </ul>
    </ConfirmDialogDemo>
  ),
};
