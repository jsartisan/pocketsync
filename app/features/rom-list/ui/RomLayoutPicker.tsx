import type { Key } from 'react-aria-components';

import { Icon } from 'ui/components/Icon';
import { useIsMobile } from 'ui/hooks/useIsMobile';
import { Tooltip, TooltipTrigger } from 'ui/components/Tooltip';
import { IconLayoutGrid, IconList, IconListDetails } from '@tabler/icons-react';
import { ToggleButtonGroup, ToggleButtonGroupItem } from 'ui/components/ToggleButtonGroup';

import type { LibraryLayout } from '@/types/settings';

const LAYOUT_OPTIONS = [
  { id: 'list', label: 'List', icon: IconList },
  { id: 'grid', label: 'Grid', icon: IconLayoutGrid },
  { id: 'details', label: 'Details', icon: IconListDetails },
] as const satisfies readonly { id: LibraryLayout; label: string; icon: unknown }[];

export type RomLayoutPickerProps = {
  value: LibraryLayout;
  onChange: (layout: LibraryLayout) => void;
};

export function RomLayoutPicker({ value, onChange }: RomLayoutPickerProps) {
  const isMobile = useIsMobile();
  const options = isMobile
    ? LAYOUT_OPTIONS.filter((layout) => layout.id !== 'details')
    : LAYOUT_OPTIONS;
  const handleSelectionChange = (keys: Set<Key>) => {
    const option = options.find((layout) => keys.has(layout.id));
    if (option) onChange(option.id);
  };

  return (
    <ToggleButtonGroup
      aria-label="Layout"
      size="icon-sm"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={handleSelectionChange}
    >
      {options.map((layout) => (
        <TooltipTrigger key={layout.id} delay={500}>
          <ToggleButtonGroupItem id={layout.id} aria-label={layout.label}>
            <Icon icon={layout.icon} size="sm" />
          </ToggleButtonGroupItem>
          <Tooltip>{layout.label}</Tooltip>
        </TooltipTrigger>
      ))}
    </ToggleButtonGroup>
  );
}
