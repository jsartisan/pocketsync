import { cn } from 'ui/lib/utils';
import { useMatchRoute } from '@tanstack/react-router';
import { Button, GridList, GridListItem, useDragAndDrop } from 'react-aria-components';

import type { Shelf } from '@/entities/rom/model/shelf';
import { getSystemDisplayName } from '@/utils/systems';
import type { SystemCode } from '@/types/system';
import { SidebarCount } from '@/shared/ui/SidebarCount';
import { sidebarNavLinkStyles } from '@/shared/ui/SidebarNavLink';

export type SystemsSectionProps = {
  shelf: Shelf;
  systems: [SystemCode, number][];
  onReorder: (order: SystemCode[]) => void;
};

export function SystemsSection({ shelf, systems, onReorder }: SystemsSectionProps) {
  const matchRoute = useMatchRoute();
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ 'text/plain': String(key) })),
    onReorder: (event) => {
      const order = systems.map(([code]) => code);
      const moving = order.filter((code) => event.keys.has(code));
      const rest = order.filter((code) => !event.keys.has(code));
      const targetIndex = rest.indexOf(event.target.key as SystemCode);
      const insertAt = event.target.dropPosition === 'before' ? targetIndex : targetIndex + 1;
      rest.splice(insertAt, 0, ...moving);
      onReorder(rest);
    },
  });

  return (
    <GridList
      aria-label="Systems"
      items={systems.map(([code, count]) => ({ id: code, count }))}
      dragAndDropHooks={dragAndDropHooks}
      className="flex flex-col gap-0.5"
    >
      {(item) => {
        const isCurrent = !!matchRoute({
          to: '/$shelf/systems/$system',
          params: { shelf, system: item.id },
          fuzzy: true,
        });
        return (
          <GridListItem
            id={item.id}
            textValue={getSystemDisplayName(item.id)}
            href={`/${shelf}/systems/${item.id}`}
            aria-current={isCurrent ? 'page' : undefined}
            data-current={isCurrent || undefined}
            className={cn(
              sidebarNavLinkStyles,
              'hover:bg-accent dragging:opacity-50 drop-target:bg-accent flex cursor-default items-center px-2 outline-hidden focus-visible:ring-2'
            )}
          >
            <Button slot="drag" className="sr-only">
              Reorder {getSystemDisplayName(item.id)}
            </Button>
            <span className="truncate">{getSystemDisplayName(item.id)}</span>
            <SidebarCount count={item.count} />
          </GridListItem>
        );
      }}
    </GridList>
  );
}
