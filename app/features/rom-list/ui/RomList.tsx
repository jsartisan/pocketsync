import type { MouseEvent, PointerEvent } from 'react';
import type { Key, Selection } from 'react-aria-components';

import { useRef } from 'react';

import { cn } from 'ui/lib/utils';
import { useIsMobile } from 'ui/hooks/useIsMobile';
import { Skeleton } from 'ui/components/Skeleton';
import { itemStyles } from 'ui/components/ListBox';
import {
  GridLayout,
  ListBox,
  ListBoxItem,
  ListLayout,
  Size,
  Virtualizer,
} from 'react-aria-components';

import type { Rom } from '@/types/rom';
import type { LibraryLayout } from '@/types/settings';
import { RomGridTile } from '@/entities/rom/ui/RomGridTile';
import { RomListItem } from '@/entities/rom/ui/RomListItem';
import type { RomRowState } from '@/entities/rom/model/shelf';

import { RomDetailsRow } from './RomDetailsRow';
import { RomDetailsHeader } from './RomDetailsHeader';
import { selectionAfterClick, type ClickModifiers } from '../lib/rom-selection';

const SKELETON_WIDTHS = [210, 330, 185, 275, 190, 245, 320, 205, 295, 180, 260, 340, 225, 305, 195];

const GRID_OPTIONS = {
  minItemSize: new Size(132, 236),
  maxItemSize: new Size(180, 300),
  minSpace: new Size(8, 8),
};

// Phones get 44px rows, the touch target size, and the `max-md:h-11` class below.
const ROW_HEIGHTS = { list: 24, details: 28, touch: 44 };

// The virtualizer sizes rows and grid columns from the scroller's full width, padding included,
// so layouts whose cells must fit use margin instead.
const ITEMS = {
  list: {
    scroller: 'px-5 max-md:px-3',
    className: 'h-6 gap-2 px-2 py-0 max-md:h-11',
    Item: RomListItem,
  },
  details: { scroller: 'mx-5', className: 'h-7 px-2 py-0', Item: RomDetailsRow },
  grid: {
    scroller: 'mx-3',
    className: 'flex-col items-stretch rounded-lg p-1.5',
    Item: RomGridTile,
  },
} satisfies Record<LibraryLayout, object>;

export type RomListProps = {
  roms: Rom[];
  layout: LibraryLayout;
  loading: boolean;
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  /** Whether each game shows as installed, dimmed, or missing its file. */
  stateOf: (rom: Rom) => RomRowState;
  /** Opens a game's page: a double click or Enter, or a tap on a touch screen. */
  onOpen: (id: string) => void;
};

export function RomList({
  roms,
  layout,
  loading,
  selectedIds,
  onSelectionChange,
  stateOf,
  onOpen,
}: RomListProps) {
  // react-aria's own Shift-click range drops its anchor when the detail pane
  // opens and resizes the list, so pointer clicks use the library's rules.
  const pointerClick = useRef<(ClickModifiers & { id: string; repeat?: boolean }) | null>(null);
  const isMobile = useIsMobile();

  if (loading) {
    return (
      <div className="flex flex-col gap-0.5 px-5 py-2">
        {SKELETON_WIDTHS.map((width) => (
          <Skeleton key={width} className="h-6 rounded-lg" style={{ width }} />
        ))}
      </div>
    );
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Touch keeps react-aria's own rules: a tap opens the game, a long press starts selecting.
    const row =
      event.pointerType === 'touch'
        ? null
        : (event.target as HTMLElement).closest<HTMLElement>('[data-key]');
    pointerClick.current = row?.dataset.key
      ? { id: row.dataset.key, toggle: event.ctrlKey || event.metaKey, range: event.shiftKey }
      : null;
  };

  // A double-click opens the game, so its second click must not deselect the row.
  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.detail > 1 && pointerClick.current) pointerClick.current.repeat = true;
  };

  const applyPointerClick = () => {
    const click = pointerClick.current;
    pointerClick.current = null;
    if (!click) return false;
    const ids = roms.map((rom) => rom.id);
    onSelectionChange(
      click.repeat ? [click.id] : selectionAfterClick(selectedIds, ids, click.id, click)
    );
    return true;
  };

  const handleSelectionChange = (keys: Selection) => {
    if (applyPointerClick()) return;
    onSelectionChange(keys === 'all' ? roms.map((rom) => rom.id) : [...keys].map(String));
  };

  const handleAction = (key: Key) => onOpen(String(key));

  const { scroller, className, Item } = ITEMS[layout];

  const listBox = (
    <ListBox
      aria-label="ROMs"
      items={roms}
      layout={layout === 'grid' ? 'grid' : 'stack'}
      selectionMode="multiple"
      selectionBehavior="replace"
      selectedKeys={selectedIds}
      onSelectionChange={handleSelectionChange}
      onAction={handleAction}
      className={cn(
        'min-h-0 flex-1 overflow-x-hidden overflow-y-auto pb-4 outline-none [scrollbar-gutter:stable]',
        scroller
      )}
    >
      {(rom) => (
        <ListBoxItem
          id={rom.id}
          textValue={rom.displayName}
          className={(renderProps) => itemStyles({ ...renderProps, className })}
        >
          <Item rom={rom} state={stateOf(rom)} />
        </ListBoxItem>
      )}
    </ListBox>
  );

  return (
    <div
      className="flex h-full flex-col"
      onPointerDownCapture={handlePointerDown}
      onMouseDownCapture={handleMouseDown}
      onClickCapture={applyPointerClick}
    >
      {layout === 'details' ? <RomDetailsHeader /> : null}
      {layout === 'grid' ? (
        <Virtualizer key={layout} layout={GridLayout} layoutOptions={GRID_OPTIONS}>
          {listBox}
        </Virtualizer>
      ) : (
        <Virtualizer
          key={layout}
          layout={ListLayout}
          layoutOptions={{
            rowHeight: isMobile ? ROW_HEIGHTS.touch : ROW_HEIGHTS[layout],
            padding: 0,
          }}
        >
          {listBox}
        </Virtualizer>
      )}
    </div>
  );
}
