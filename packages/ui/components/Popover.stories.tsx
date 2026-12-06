import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconInfoCircle } from '@tabler/icons-react';

import { Button } from './Button';
import { Popover } from './Popover';
import { TextField } from './TextField';
import { Dialog, DialogTrigger } from './Dialog';

const PLACEMENTS = [
  'top',
  'top start',
  'top end',
  'bottom',
  'bottom start',
  'bottom end',
  'left',
  'right',
] as const;

const meta = {
  title: 'Components/Popover',
  component: Popover,
  argTypes: {
    placement: { control: 'select', options: PLACEMENTS },
    showArrow: { control: 'boolean' },
  },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof Popover>;

export const Playground: Story = {
  args: { placement: 'bottom', showArrow: false },
  render: (args) => (
    <DialogTrigger>
      <Button variant="outline">Credits</Button>
      <Popover {...args}>
        <Dialog aria-label="Credits">
          <p className="text-sm font-medium">1,240 credits left</p>
          <p className="text-muted-foreground mt-1 text-sm">
            Enough for roughly 310 images at the current model.
          </p>
        </Dialog>
      </Popover>
    </DialogTrigger>
  ),
};

export const WithArrow: Story = {
  render: () => (
    <DialogTrigger>
      <Button variant="ghost" size="icon" aria-label="About this skill">
        <IconInfoCircle />
      </Button>
      <Popover showArrow placement="top">
        <Dialog aria-label="About this skill">
          <p className="text-sm">
            Product on Model places a flat product shot on a generated model
            that matches your brand guidelines.
          </p>
        </Dialog>
      </Popover>
    </DialogTrigger>
  ),
};

export const WithForm: Story = {
  render: () => (
    <DialogTrigger>
      <Button variant="outline">Invite member</Button>
      <Popover placement="bottom start" className="w-80">
        <Dialog aria-label="Invite member">
          {({ close }) => (
            <div className="flex flex-col gap-3">
              <TextField
                label="Email"
                type="email"
                placeholder="maya@example.com"
                autoFocus
              />
              <Button size="sm" onPress={close}>
                Send invite
              </Button>
            </div>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  ),
};

export const Placements: Story = {
  render: () => (
    <div className="grid grid-cols-3 gap-3">
      {PLACEMENTS.map((placement) => (
        <DialogTrigger key={placement}>
          <Button variant="outline">{placement}</Button>
          <Popover placement={placement} className="w-48">
            <Dialog aria-label={placement}>
              <p className="text-sm">Anchored {placement}.</p>
            </Dialog>
          </Popover>
        </DialogTrigger>
      ))}
    </div>
  ),
};
