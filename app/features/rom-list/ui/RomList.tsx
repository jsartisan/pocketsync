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
import { rowClickResult, type ClickModifiers } from '../lib/rom-selection';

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
  /** A click or tap picks a game instead of opening it. */
  selectMode: boolean;
  onSelectionChange: (ids: string[]) => void;
  /** Whether each game shows as installed, dimmed, or missing its file. */
  stateOf: (rom: Rom) => RomRowState;
  /** Opens a game's page: a plain click or Enter, or a tap on a touch screen. */
  onOpen: (id: string) => void;
};

export function RomList({
  roms,
  layout,
  loading,
  selectedIds,
  selectMode,
  onSelectionChange,
  stateOf,
  onOpen,
}: RomListProps) {
  // A mouse click is settled by the library's rules on click, so react-aria's
  // own selection and action for that press are ignored until then.
  const mouseClick = useRef<(ClickModifiers & { id: string }) | null>(null);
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
    mouseClick.current = row?.dataset.key
      ? {
          id: row.dataset.key,
          toggle: selectMode || event.ctrlKey || event.metaKey,
          range: event.shiftKey,
        }
      : null;
  };

  const handleKeyDown = () => {
    mouseClick.current = null;
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    const click = mouseClick.current;
    mouseClick.current = null;
    // A drag that ends off the pressed row clicks the list itself, so it opens nothing.
    const row = (event.target as HTMLElement).closest<HTMLElement>('[data-key]');
    if (!click || row?.dataset.key !== click.id) return;
    const ids = roms.map((rom) => rom.id);
    const result = rowClickResult(selectedIds, ids, click.id, click);
    if (result.kind === 'open') onOpen(result.id);
    else onSelectionChange(result.ids);
  };

  // A plain click already opened the game, so react-aria's double-click action is dropped.
  const handleDoubleClick = (event: MouseEvent<HTMLDivElement>) => event.stopPropagation();

  const handleSelectionChange = (keys: Selection) => {
    if (mouseClick.current) return;
    onSelectionChange(keys === 'all' ? roms.map((rom) => rom.id) : [...keys].map(String));
  };

  const handleAction = (key: Key) => {
    if (mouseClick.current) return;
    onOpen(String(key));
  };

  const { scroller, className, Item } = ITEMS[layout];

  const listBox = (
    <ListBox
      aria-label="ROMs"
      items={roms}
      layout={layout === 'grid' ? 'grid' : 'stack'}
      selectionMode="multiple"
      selectionBehavior={selectMode ? 'toggle' : 'replace'}
      selectedKeys={selectedIds}
      onSelectionChange={handleSelectionChange}
      onAction={selectMode ? undefined : handleAction}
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
      onKeyDownCapture={handleKeyDown}
      onClickCapture={handleClick}
      onDoubleClickCapture={handleDoubleClick}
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
