import type { Meta, StoryObj } from '@storybook/react-vite';

import { Modal } from './Modal';
import { Button } from './Button';
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './Dialog';

const meta = {
  title: 'Components/Modal',
  component: Modal,
  argTypes: {
    isDismissable: { control: 'boolean' },
    isKeyboardDismissDisabled: { control: 'boolean' },
  },
} satisfies Meta<typeof Modal>;

export default meta;
type Story = StoryObj<typeof Modal>;

export const Playground: Story = {
  args: { isDismissable: true, isKeyboardDismissDisabled: false },
  render: (args) => (
    <DialogTrigger>
      <Button>Open modal</Button>
      <Modal {...args}>
        <Dialog className="w-[28rem] max-w-full">
          {({ close }) => (
            <>
              <DialogHeader>
                <DialogTitle slot="title">Archive campaign</DialogTitle>
                <DialogDescription slot="description">
                  Archived campaigns stay searchable but stop accepting new
                  executions.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="outline" onPress={close}>
                  Cancel
                </Button>
                <Button onPress={close}>Archive</Button>
              </div>
            </>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  ),
};

export const NotDismissable: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Start upload</Button>
      <Modal isDismissable={false} isKeyboardDismissDisabled>
        <Dialog className="w-[28rem] max-w-full">
          {({ close }) => (
            <>
              <DialogHeader>
                <DialogTitle slot="title">
                  Uploading 36 product shots
                </DialogTitle>
                <DialogDescription slot="description">
                  Clicking outside or pressing Escape will not close this modal
                  — only the button below does.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-6 flex justify-end">
                <Button variant="outline" onPress={close}>
                  Cancel upload
                </Button>
              </div>
            </>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  ),
};

export const Wide: Story = {
  render: () => (
    <DialogTrigger>
      <Button variant="outline">Preview output</Button>
      <Modal className="w-full max-w-3xl">
        <Dialog aria-label="Output preview" className="p-0">
          <img
            src="https://picsum.photos/seed/lookbook/1200/800"
            alt="Summer Lookbook hero shot"
            className="block w-full"
          />
        </Dialog>
      </Modal>
    </DialogTrigger>
  ),
};

export const LightOverlay: Story = {
  render: () => (
    <DialogTrigger>
      <Button variant="outline">Invite member</Button>
      <Modal overlayClassName="bg-black/20 backdrop-blur-none">
        <Dialog className="w-[24rem] max-w-full">
          {({ close }) => (
            <>
              <DialogHeader>
                <DialogTitle slot="title">Invitation sent</DialogTitle>
                <DialogDescription slot="description">
                  Maya will get an email with a link to join the workspace.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-6 flex justify-end">
                <Button onPress={close}>Done</Button>
              </div>
            </>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  ),
};
