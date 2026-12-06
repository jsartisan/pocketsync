import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { IconX } from '@tabler/icons-react';

import { Icon } from './Icon';
import { Button } from './Button';
import { TextField } from './TextField';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from './Sheet';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

const meta = {
  title: 'Components/Sheet',
  component: Sheet,
  argTypes: {
    side: { control: 'select', options: SIDES },
  },
} satisfies Meta<typeof Sheet>;

export default meta;
type Story = StoryObj<typeof Sheet>;

export const Playground: Story = {
  args: { side: 'right' },
  render: (args) => (
    <Sheet side={args.side}>
      <Button variant="outline">Execution details</Button>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Ghost Mannequin</SheetTitle>
          <SheetDescription>
            24 images · finished 3 minutes ago
          </SheetDescription>
        </SheetHeader>
        <div className="text-muted-foreground px-4 text-sm">
          Started by Maya Chen for the Summer Lookbook campaign.
        </div>
      </SheetContent>
    </Sheet>
  ),
};

export const Sides: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {SIDES.map((side) => (
        <Sheet key={side} side={side}>
          <Button variant="outline">{side}</Button>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Campaign filters</SheetTitle>
              <SheetDescription>Slides in from the {side}.</SheetDescription>
            </SheetHeader>
          </SheetContent>
        </Sheet>
      ))}
    </div>
  ),
};

function GenerateSheet() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button>Generate backgrounds</Button>
      <SheetContent className="gap-0 sm:max-w-lg">
        <SheetHeader className="flex flex-row items-center gap-2">
          <SheetTitle>Background generator</SheetTitle>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Close"
            onPress={() => setOpen(false)}
            className="ml-auto"
          >
            <Icon icon={IconX} size="xs" />
          </Button>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <TextField
            label="Prompt"
            placeholder="Sunlit terrazzo studio, soft shadows"
          />
          <TextField
            label="Folder"
            defaultValue="Summer Lookbook / Backgrounds"
            description="Generated images are saved here."
          />
        </div>
        <SheetFooter>
          <div className="flex w-full gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button className="flex-1" onPress={() => setOpen(false)}>
              Generate
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export const WithFooter: Story = { render: () => <GenerateSheet /> };

export const NotDismissable: Story = {
  render: () => (
    <Sheet>
      <Button variant="outline">Review brief</Button>
      <SheetContent isDismissable={false}>
        <SheetHeader>
          <SheetTitle>Autumn Outerwear brief</SheetTitle>
          <SheetDescription>
            Clicking the backdrop does nothing here — press Escape to close.
          </SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  ),
};
