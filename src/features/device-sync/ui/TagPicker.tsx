import type { Selection } from 'react-aria-components';
import { Icon } from 'ui/components/Icon';
import { cn } from 'ui/lib/utils';
import { Button } from 'ui/components/Button';
import { IconChevronDown } from '@tabler/icons-react';
import { Menu, MenuItem, MenuTrigger } from 'ui/components/Menu';

import type { TagStats } from '@/types/rom';

import { SelectedTagChip } from './SelectedTagChip';

export type TagPickerProps = {
  tags: TagStats[];
  selected: string[];
  onChange: (selected: string[]) => void;
};

const MAX_LISTED_TAGS = 3;

function triggerLabel(selected: string[]) {
  if (selected.length === 0) return 'Choose tags to sync';
  if (selected.length > MAX_LISTED_TAGS) return `${selected.length} items selected`;
  return selected.join(', ');
}

export function TagPicker({ tags, selected, onChange }: TagPickerProps) {
  const handleSelectionChange = (keys: Selection) =>
    onChange(keys === 'all' ? tags.map(({ tag }) => tag) : [...keys].map(String));
  const handleRemove = (tag: string) => onChange(selected.filter((t) => t !== tag));
  const renderEmptyState = () => (
    <div className="text-muted-foreground px-3 py-2 text-sm">No available options</div>
  );

  return (
    <div className="flex flex-col gap-1.5">
      <MenuTrigger>
        <Button variant="input" className="w-full justify-between font-normal">
          <span className={cn('truncate', selected.length === 0 && 'text-muted-foreground')}>
            {triggerLabel(selected)}
          </span>
          <Icon icon={IconChevronDown} size="sm" className="text-muted-foreground" />
        </Button>
        <Menu
          aria-label="Tags to sync"
          className="w-(--trigger-width)"
          items={tags}
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={handleSelectionChange}
          renderEmptyState={renderEmptyState}
        >
          {(item) => <MenuItem id={item.tag}>{item.tag}</MenuItem>}
        </Menu>
      </MenuTrigger>
      {selected.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((tag) => (
            <SelectedTagChip key={tag} tag={tag} onRemove={handleRemove} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
