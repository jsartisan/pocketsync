import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconPhoto, IconUsers, IconVideo } from '@tabler/icons-react';

import { Icon } from './Icon';
import { DropdownItem, DropdownSection, ListBox, ListBoxItem } from './ListBox';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './Empty';

const SELECTION_MODES = ['none', 'single', 'multiple'] as const;

const MEMBERS = [
  { id: 'amara', name: 'Amara Okafor' },
  { id: 'jonas', name: 'Jonas Lindqvist' },
  { id: 'mei', name: 'Mei Tanaka' },
  { id: 'rafael', name: 'Rafael Souza' },
];

const meta = {
  title: 'Components/ListBox',
  component: ListBox,
  args: {
    'aria-label': 'Team members',
    selectionMode: 'single',
    children: MEMBERS.map((member) => (
      <ListBoxItem key={member.id} id={member.id}>
        {member.name}
      </ListBoxItem>
    )),
  },
  argTypes: {
    selectionMode: { control: 'select', options: SELECTION_MODES },
    children: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-64">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ListBox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Multiple: Story = {
  args: { selectionMode: 'multiple', defaultSelectedKeys: ['amara', 'mei'] },
};

export const DisabledItems: Story = {
  args: { disabledKeys: ['jonas'], defaultSelectedKeys: ['amara'] },
};

export const WithIcons: Story = {
  args: {
    'aria-label': 'Output type',
    defaultSelectedKeys: ['image'],
    children: (
      <>
        <ListBoxItem id="image" textValue="Images">
          <Icon icon={IconPhoto} size="sm" />
          Images
        </ListBoxItem>
        <ListBoxItem id="video" textValue="Video">
          <Icon icon={IconVideo} size="sm" />
          Video
        </ListBoxItem>
      </>
    ),
  },
};

export const DropdownSections: Story = {
  args: {
    'aria-label': 'Aspect ratio',
    defaultSelectedKeys: ['4:5'],
    children: (
      <>
        <DropdownSection title="Social">
          <DropdownItem id="1:1">1:1 — Square</DropdownItem>
          <DropdownItem id="4:5">4:5 — Portrait</DropdownItem>
          <DropdownItem id="9:16">9:16 — Story</DropdownItem>
        </DropdownSection>
        <DropdownSection title="Web">
          <DropdownItem id="16:9">16:9 — Landscape</DropdownItem>
          <DropdownItem id="3:2">3:2 — Hero</DropdownItem>
        </DropdownSection>
      </>
    ),
  },
};

export const EmptyState: Story = {
  args: {
    children: [],
    renderEmptyState: () => (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon icon={IconUsers} size="lg" />
          </EmptyMedia>
          <EmptyTitle>No team members</EmptyTitle>
          <EmptyDescription>
            Invite someone to share campaigns.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ),
  },
};
