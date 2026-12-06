import type { Selection } from 'react-aria-components';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { useState } from 'react';
import {
  IconCopy,
  IconDots,
  IconDownload,
  IconPencil,
  IconShare,
  IconTrash,
} from '@tabler/icons-react';

import { Icon } from './Icon';
import { Button } from './Button';
import {
  Menu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  MenuTrigger,
} from './Menu';

const PLACEMENTS = [
  'bottom',
  'bottom start',
  'bottom end',
  'top',
  'top start',
  'top end',
  'left',
  'right',
] as const;

const meta = {
  title: 'Components/Menu',
  component: Menu,
  argTypes: {
    placement: { control: 'select', options: PLACEMENTS },
  },
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof Menu>;

export const Playground: Story = {
  args: { placement: 'bottom start' },
  render: (args) => (
    <MenuTrigger>
      <Button variant="outline">Campaign actions</Button>
      <Menu placement={args.placement}>
        <MenuItem id="rename">Rename</MenuItem>
        <MenuItem id="duplicate">Duplicate</MenuItem>
        <MenuItem id="share">Share with team</MenuItem>
        <MenuSeparator />
        <MenuItem id="archive">Archive</MenuItem>
      </Menu>
    </MenuTrigger>
  ),
};

export const WithIcons: Story = {
  render: () => (
    <MenuTrigger>
      <Button variant="ghost" size="icon" aria-label="Execution actions">
        <IconDots />
      </Button>
      <Menu placement="bottom end">
        <MenuItem id="rename" textValue="Rename">
          <Icon icon={IconPencil} size="sm" />
          Rename
        </MenuItem>
        <MenuItem id="duplicate" textValue="Duplicate">
          <Icon icon={IconCopy} size="sm" />
          Duplicate
        </MenuItem>
        <MenuItem id="download" textValue="Download outputs">
          <Icon icon={IconDownload} size="sm" />
          Download outputs
        </MenuItem>
        <MenuSeparator />
        <MenuItem id="delete" textValue="Delete">
          <Icon icon={IconTrash} size="sm" />
          Delete
        </MenuItem>
      </Menu>
    </MenuTrigger>
  ),
};

export const Sections: Story = {
  render: () => (
    <MenuTrigger>
      <Button variant="outline">Run skill</Button>
      <Menu>
        <MenuSection title="Apparel">
          <MenuItem id="product-on-model">Product on Model</MenuItem>
          <MenuItem id="ghost-mannequin">Ghost Mannequin</MenuItem>
        </MenuSection>
        <MenuSeparator />
        <MenuSection title="Scenes">
          <MenuItem id="background-swap">Background Swap</MenuItem>
          <MenuItem id="lifestyle-scene">Lifestyle Scene</MenuItem>
        </MenuSection>
      </Menu>
    </MenuTrigger>
  ),
};

function AspectRatioMenu() {
  const [selected, setSelected] = useState<Selection>(new Set(['4:5']));

  return (
    <MenuTrigger>
      <Button variant="outline">Aspect ratio</Button>
      <Menu
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={selected}
        onSelectionChange={setSelected}
      >
        <MenuItem id="1:1">1:1</MenuItem>
        <MenuItem id="4:5">4:5</MenuItem>
        <MenuItem id="16:9">16:9</MenuItem>
        <MenuItem id="9:16">9:16</MenuItem>
      </Menu>
    </MenuTrigger>
  );
}

export const SingleSelection: Story = { render: () => <AspectRatioMenu /> };

function StatusFilterMenu() {
  const [selected, setSelected] = useState<Selection>(
    new Set(['running', 'completed']),
  );

  return (
    <MenuTrigger>
      <Button variant="outline">Execution status</Button>
      <Menu
        selectionMode="multiple"
        selectedKeys={selected}
        onSelectionChange={setSelected}
      >
        <MenuItem id="queued">Queued</MenuItem>
        <MenuItem id="running">Running</MenuItem>
        <MenuItem id="completed">Completed</MenuItem>
        <MenuItem id="failed">Failed</MenuItem>
      </Menu>
    </MenuTrigger>
  );
}

export const MultipleSelection: Story = {
  render: () => <StatusFilterMenu />,
};

export const DisabledItems: Story = {
  render: () => (
    <MenuTrigger>
      <Button variant="outline">Share</Button>
      <Menu disabledKeys={['publish']}>
        <MenuItem id="link" textValue="Copy link">
          <Icon icon={IconShare} size="sm" />
          Copy link
        </MenuItem>
        <MenuItem id="download" textValue="Download outputs">
          <Icon icon={IconDownload} size="sm" />
          Download outputs
        </MenuItem>
        <MenuItem id="publish">Publish to marketplace</MenuItem>
      </Menu>
    </MenuTrigger>
  ),
};
