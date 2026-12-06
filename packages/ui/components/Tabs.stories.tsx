import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconLayoutGrid, IconList, IconTable } from '@tabler/icons-react';

import { TabPanel, Tabs, TabsList, TabsTrigger } from './Tabs';

const ORIENTATIONS = ['horizontal', 'vertical'] as const;
const SIZES = ['xs', 'sm', 'default', 'lg'] as const;

const meta = {
  title: 'Components/Tabs',
  component: Tabs,
  parameters: { layout: 'padded' },
  argTypes: {
    orientation: { control: 'select', options: ORIENTATIONS },
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof Tabs>;

export const Playground: Story = {
  args: { orientation: 'horizontal' },
  render: (args) => (
    <Tabs {...args} className="max-w-xl">
      <TabsList aria-label="Campaign sections">
        <TabsTrigger id="outputs">Outputs</TabsTrigger>
        <TabsTrigger id="executions">Executions</TabsTrigger>
        <TabsTrigger id="brief">Brief</TabsTrigger>
      </TabsList>
      <TabPanel id="outputs" className="text-muted-foreground text-sm">
        148 images generated across 6 executions.
      </TabPanel>
      <TabPanel id="executions" className="text-muted-foreground text-sm">
        2 running, 4 completed this week.
      </TabPanel>
      <TabPanel id="brief" className="text-muted-foreground text-sm">
        Autumn outerwear on neutral studio backdrops, 4:5 for social.
      </TabPanel>
    </Tabs>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      {SIZES.map((size) => (
        <Tabs key={size}>
          <TabsList aria-label={`Size ${size}`} size={size}>
            <TabsTrigger id="skills">Skills</TabsTrigger>
            <TabsTrigger id="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger id="team">Team</TabsTrigger>
          </TabsList>
          <TabPanel id="skills" className="text-muted-foreground text-sm">
            size=&quot;{size}&quot;
          </TabPanel>
          <TabPanel id="campaigns" className="text-muted-foreground text-sm">
            size=&quot;{size}&quot;
          </TabPanel>
          <TabPanel id="team" className="text-muted-foreground text-sm">
            size=&quot;{size}&quot;
          </TabPanel>
        </Tabs>
      ))}
    </div>
  ),
};

export const IconTabs: Story = {
  render: () => (
    <Tabs defaultSelectedKey="grid">
      <TabsList aria-label="Output layout" size="icon">
        <TabsTrigger id="grid" aria-label="Grid">
          <IconLayoutGrid />
        </TabsTrigger>
        <TabsTrigger id="list" aria-label="List">
          <IconList />
        </TabsTrigger>
        <TabsTrigger id="table" aria-label="Table">
          <IconTable />
        </TabsTrigger>
      </TabsList>
      <TabPanel id="grid" className="text-muted-foreground text-sm">
        Outputs as a justified grid.
      </TabPanel>
      <TabPanel id="list" className="text-muted-foreground text-sm">
        Outputs as a list with prompts.
      </TabPanel>
      <TabPanel id="table" className="text-muted-foreground text-sm">
        Outputs as a table with metadata.
      </TabPanel>
    </Tabs>
  ),
};

export const Vertical: Story = {
  render: () => (
    <Tabs orientation="vertical" className="max-w-xl">
      <TabsList aria-label="Organization settings">
        <TabsTrigger id="general">General</TabsTrigger>
        <TabsTrigger id="members">Team members</TabsTrigger>
        <TabsTrigger id="billing">Billing</TabsTrigger>
      </TabsList>
      <TabPanel id="general" className="text-muted-foreground text-sm">
        Organization name, logo and default campaign folder.
      </TabPanel>
      <TabPanel id="members" className="text-muted-foreground text-sm">
        8 members, 2 pending invitations.
      </TabPanel>
      <TabPanel id="billing" className="text-muted-foreground text-sm">
        1,240 credits left on the Studio plan.
      </TabPanel>
    </Tabs>
  ),
};

export const DisabledTab: Story = {
  render: () => (
    <Tabs disabledKeys={['analytics']}>
      <TabsList aria-label="Skill sections">
        <TabsTrigger id="builder">Builder</TabsTrigger>
        <TabsTrigger id="runs">Runs</TabsTrigger>
        <TabsTrigger id="analytics">Analytics</TabsTrigger>
      </TabsList>
      <TabPanel id="builder" className="text-muted-foreground text-sm">
        Nodes and generators that make up the skill.
      </TabPanel>
      <TabPanel id="runs" className="text-muted-foreground text-sm">
        Every execution of this skill, newest first.
      </TabPanel>
      <TabPanel id="analytics" className="text-muted-foreground text-sm">
        Not available yet.
      </TabPanel>
    </Tabs>
  ),
};
