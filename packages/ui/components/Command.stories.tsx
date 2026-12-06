import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import { IconChevronDown, IconSparkles, IconUser } from '@tabler/icons-react';

import { Icon } from './Icon';
import { Button } from './Button';
import { Popover } from './Popover';
import { DialogTrigger } from './Dialog';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from './Command';

const SKILLS = [
  { id: 'product-on-model', label: 'Product on Model' },
  { id: 'ghost-mannequin', label: 'Ghost Mannequin' },
  { id: 'background-swap', label: 'Background Swap' },
  { id: 'lifestyle-scene', label: 'Lifestyle Scene' },
  { id: 'flat-lay-composer', label: 'Flat Lay Composer' },
];

const MEMBERS = [
  { id: 'maya', label: 'Maya Chen' },
  { id: 'jonas', label: 'Jonas Weber' },
  { id: 'priya', label: 'Priya Nair' },
];

const meta = {
  title: 'Components/Command',
  component: Command,
} satisfies Meta<typeof Command>;

export default meta;
type Story = StoryObj<typeof Command>;

function SkillPicker() {
  const [isOpen, setIsOpen] = useState(false);
  const [skillId, setSkillId] = useState(SKILLS[0].id);
  const skill = SKILLS.find((item) => item.id === skillId);

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button variant="outline">
        {skill?.label}
        <IconChevronDown />
      </Button>
      <Popover placement="bottom start" className="p-0">
        <Command>
          <CommandInput
            autoFocus
            label="Search skills"
            placeholder="Search skills…"
          />
          <CommandList
            label="Skills"
            onAction={(key) => {
              setSkillId(String(key));
              setIsOpen(false);
            }}
            renderEmptyState={() => (
              <CommandEmpty>No skill by that name</CommandEmpty>
            )}
          >
            <CommandGroup>
              {SKILLS.map((item) => (
                <CommandItem key={item.id} id={item.id} textValue={item.label}>
                  <span className="truncate">{item.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </Popover>
    </DialogTrigger>
  );
}

export const InPopover: Story = { render: () => <SkillPicker /> };

export const InlinePanel: Story = {
  render: () => (
    <Command className="w-72 rounded-md border">
      <CommandInput
        label="Search skills and members"
        placeholder="Search skills and members…"
      />
      <CommandList
        label="Results"
        renderEmptyState={() => <CommandEmpty>Nothing matches</CommandEmpty>}
      >
        <CommandGroup heading="Skills">
          {SKILLS.map((item) => (
            <CommandItem key={item.id} id={item.id} textValue={item.label}>
              <Icon
                icon={IconSparkles}
                size="sm"
                className="text-muted-foreground"
              />
              <span className="truncate">{item.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Team members">
          {MEMBERS.map((item) => (
            <CommandItem key={item.id} id={item.id} textValue={item.label}>
              <Icon
                icon={IconUser}
                size="sm"
                className="text-muted-foreground"
              />
              <span className="truncate">{item.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  ),
};

export const EmptyList: Story = {
  render: () => (
    <Command className="w-72 rounded-md border">
      <CommandInput label="Search skills" placeholder="Search skills…" />
      <CommandList
        label="Skills"
        renderEmptyState={() => <CommandEmpty>Loading skills…</CommandEmpty>}
      >
        {[]}
      </CommandList>
    </Command>
  ),
};
