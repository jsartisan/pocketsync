import type { Selection } from 'react-aria-components';

import { Skeleton } from 'ui/components/Skeleton';
import { itemStyles } from 'ui/components/ListBox';
import { ListBox, ListBoxItem, ListLayout, Virtualizer } from 'react-aria-components';

import type { Rom } from '@/types/rom';
import { RomListItem } from '@/entities/rom/ui/RomListItem';

const ROW_HEIGHT = 24;
const SKELETON_WIDTHS = [210, 330, 185, 275, 190, 245, 320, 205, 295, 180, 260, 340, 225, 305, 195];

export type RomListProps = {
  roms: Rom[];
  loading: boolean;
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
};

export function RomList({ roms, loading, selectedIds, onSelectionChange }: RomListProps) {
  if (loading) {
    return (
      <div className="flex flex-col gap-0.5 px-5 py-2">
        {SKELETON_WIDTHS.map((width) => (
          <Skeleton key={width} className="h-6 rounded-lg" style={{ width }} />
        ))}
      </div>
    );
  }

  const handleSelectionChange = (keys: Selection) => {
    onSelectionChange(keys === 'all' ? roms.map((rom) => rom.id) : [...keys].map(String));
  };

  return (
    <Virtualizer layout={ListLayout} layoutOptions={{ rowHeight: ROW_HEIGHT, padding: 0 }}>
      <ListBox
        aria-label="ROMs"
        items={roms}
        selectionMode="multiple"
        selectionBehavior="replace"
        selectedKeys={selectedIds}
        onSelectionChange={handleSelectionChange}
        className="h-full overflow-x-hidden overflow-y-auto px-5 pb-4 outline-none"
      >
        {(rom) => (
          <ListBoxItem
            id={rom.id}
            textValue={rom.displayName}
            className={(renderProps) =>
              itemStyles({ ...renderProps, className: 'h-6 gap-2 px-2 py-0' })
            }
          >
            <RomListItem rom={rom} />
          </ListBoxItem>
        )}
      </ListBox>
    </Virtualizer>
  );
}
