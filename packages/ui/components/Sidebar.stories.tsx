import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState, type ComponentProps, type CSSProperties } from 'react';
import {
  IconCoins,
  IconHistory,
  IconPhoto,
  IconPlus,
  IconSettings,
  IconSmartHome,
  IconUsers,
  IconWand,
} from '@tabler/icons-react';

import { Icon } from './Icon';
import { Avatar } from './Avatar';
import {
  Sidebar,
  SIDEBAR_WIDTH,
  SIDEBAR_WIDTH_ICON,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLinkButton,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from './Sidebar';

const VARIANTS = ['sidebar', 'floating', 'inset'] as const;
const COLLAPSIBLE = ['offcanvas', 'icon', 'none'] as const;

const SIDEBAR_VARS = {
  '--sidebar-width': SIDEBAR_WIDTH,
  '--sidebar-width-icon': SIDEBAR_WIDTH_ICON,
} as CSSProperties;

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: IconSmartHome },
  { id: 'skills', label: 'Skills', icon: IconWand },
  { id: 'executions', label: 'Executions', icon: IconHistory, badge: 12 },
  { id: 'team', label: 'Team members', icon: IconUsers },
  { id: 'credits', label: 'Credits', icon: IconCoins },
];

const ASSET_FOLDERS = ['Product shots', 'Backgrounds', 'Brand styles'];

function StudioSidebar(props: ComponentProps<typeof Sidebar>) {
  const [activeId, setActiveId] = useState('skills');

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg">
              <Avatar name="Northwind Studio" size="sm" />
              <span>Northwind Studio</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {NAV_ITEMS.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuLinkButton
                    isActive={item.id === activeId}
                    tooltip={item.label}
                    onPress={() => setActiveId(item.id)}
                  >
                    <Icon icon={item.icon} size="sm" />
                    <span>{item.label}</span>
                  </SidebarMenuLinkButton>
                  {item.badge != null && (
                    <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Assets</SidebarGroupLabel>
          <SidebarGroupAction aria-label="New folder">
            <Icon icon={IconPlus} size="sm" />
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              <SidebarMenuItem>
                <SidebarMenuButton>
                  <Icon icon={IconPhoto} size="sm" />
                  <span>Uploads</span>
                </SidebarMenuButton>
                <SidebarMenuSub>
                  {ASSET_FOLDERS.map((folder) => (
                    <SidebarMenuSubItem key={folder}>
                      <SidebarMenuSubButton href="#">
                        <span>{folder}</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton>
              <Icon icon={IconSettings} size="sm" />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function PageInset() {
  return (
    <SidebarInset>
      <header className="flex h-12 items-center gap-2 border-b px-3">
        <SidebarTrigger />
        <span className="text-sm font-medium">Skills</span>
      </header>
      <div className="text-muted-foreground p-6 text-sm">
        Toggle the sidebar with the button above, the rail on its edge, or
        Cmd/Ctrl+B.
      </div>
    </SidebarInset>
  );
}

const meta = {
  title: 'Components/Sidebar',
  component: Sidebar,
  parameters: { layout: 'fullscreen' },
  args: { variant: 'sidebar', collapsible: 'icon' },
  argTypes: {
    variant: { control: 'select', options: VARIANTS },
    collapsible: { control: 'select', options: COLLAPSIBLE },
  },
  decorators: [
    (Story) => (
      <div
        className="bg-sidebar h-[600px] overflow-hidden rounded-lg border"
        style={SIDEBAR_VARS}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof Sidebar>;

export const Playground: Story = {
  render: (args) => (
    <SidebarProvider>
      <StudioSidebar {...args} />
      <PageInset />
    </SidebarProvider>
  ),
};

function CollapsedSidebar(props: ComponentProps<typeof Sidebar>) {
  const [open, setOpen] = useState(false);

  return (
    <SidebarProvider open={open} onOpenChange={setOpen}>
      <StudioSidebar {...props} />
      <PageInset />
    </SidebarProvider>
  );
}

export const CollapsedToIcons: Story = {
  args: { collapsible: 'icon' },
  render: (args) => <CollapsedSidebar {...args} />,
};

export const Floating: Story = {
  args: { variant: 'floating' },
  render: (args) => (
    <SidebarProvider>
      <StudioSidebar {...args} />
      <PageInset />
    </SidebarProvider>
  ),
};

export const Inset: Story = {
  args: { variant: 'inset' },
  render: (args) => (
    <SidebarProvider>
      <StudioSidebar {...args} />
      <PageInset />
    </SidebarProvider>
  ),
};

export const Loading: Story = {
  render: (args) => (
    <SidebarProvider>
      <Sidebar {...args} collapsible="none">
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            <SidebarMenu className="gap-1">
              {Array.from({ length: 5 }, (_, index) => (
                <SidebarMenuItem key={index}>
                  <SidebarMenuSkeleton showIcon />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <PageInset />
    </SidebarProvider>
  ),
};
