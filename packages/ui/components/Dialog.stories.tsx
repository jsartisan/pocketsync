import type { Meta, StoryObj } from '@storybook/react-vite';

import { Modal } from './Modal';
import { Button } from './Button';
import { Popover } from './Popover';
import { TextField } from './TextField';
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './Dialog';

const meta = {
  title: 'Components/Dialog',
  component: Dialog,
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof Dialog>;

export const InModal: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Share campaign</Button>
      <Modal>
        <Dialog className="w-[28rem] max-w-full">
          {({ close }) => (
            <>
              <DialogHeader>
                <DialogTitle slot="title">Share Summer Lookbook</DialogTitle>
                <DialogDescription slot="description">
                  Anyone on your team with the link can view the campaign and
                  its outputs.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="outline" onPress={close}>
                  Cancel
                </Button>
                <Button onPress={close}>Copy link</Button>
              </div>
            </>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  ),
};

export const WithForm: Story = {
  render: () => (
    <DialogTrigger>
      <Button>New campaign</Button>
      <Modal>
        <Dialog className="w-[28rem] max-w-full">
          {({ close }) => (
            <>
              <DialogHeader>
                <DialogTitle slot="title">New campaign</DialogTitle>
                <DialogDescription slot="description">
                  Campaigns group the executions and outputs for one launch.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-4 flex flex-col gap-4">
                <TextField
                  label="Name"
                  placeholder="Autumn Outerwear"
                  autoFocus
                />
                <TextField
                  label="Client"
                  placeholder="Northwind Apparel"
                  description="Shown on briefs and invoices."
                />
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="outline" onPress={close}>
                  Cancel
                </Button>
                <Button onPress={close}>Create campaign</Button>
              </div>
            </>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  ),
};

export const InPopover: Story = {
  render: () => (
    <DialogTrigger>
      <Button variant="outline">Rename skill</Button>
      <Popover placement="bottom start">
        <Dialog aria-label="Rename skill">
          {({ close }) => (
            <div className="flex flex-col gap-3">
              <TextField
                aria-label="Skill name"
                defaultValue="Product on Model"
                autoFocus
              />
              <Button size="sm" onPress={close}>
                Save
              </Button>
            </div>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  ),
};

export const LongContent: Story = {
  render: () => (
    <DialogTrigger>
      <Button variant="outline">View execution log</Button>
      <Modal className="max-h-[24rem]">
        <Dialog className="w-[28rem] max-w-full">
          <DialogHeader>
            <DialogTitle slot="title">Execution log</DialogTitle>
            <DialogDescription slot="description">
              Ghost Mannequin · 24 images
            </DialogDescription>
          </DialogHeader>
          <ol className="text-muted-foreground mt-4 flex flex-col gap-2 text-sm">
            {Array.from({ length: 24 }, (_, index) => (
              <li key={index}>
                Image {index + 1} of 24 rendered and saved to outputs
              </li>
            ))}
          </ol>
        </Dialog>
      </Modal>
    </DialogTrigger>
  ),
};
