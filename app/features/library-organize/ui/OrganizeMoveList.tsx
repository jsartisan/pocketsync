import { Icon } from 'ui/components/Icon';
import { IconArrowRight } from '@tabler/icons-react';

import type { PlannedUnit } from '@/types/organize';

import { groupUnits } from '../model/organize-plan';

export type OrganizeMoveListProps = {
  units: PlannedUnit[];
};

/** Every planned move, grouped by system, old path then new path. */
export function OrganizeMoveList({ units }: OrganizeMoveListProps) {
  return (
    <div className="bg-card max-h-96 overflow-auto rounded-md border p-3">
      {groupUnits(units).map((group) => (
        <section key={group.key} className="mb-3 last:mb-0">
          <h4 className="text-sm font-semibold">
            {group.label}{' '}
            <span className="text-muted-foreground font-normal">{group.units.length}</span>
          </h4>
          <ul className="mt-1 space-y-1">
            {group.units.flatMap((unit) =>
              unit.moves.map((move) => (
                <li key={move.from} className="flex flex-wrap items-center gap-1 font-mono text-xs">
                  <span className="text-muted-foreground break-all">{move.from}</span>
                  <Icon
                    icon={IconArrowRight}
                    size="xs"
                    className="text-muted-foreground shrink-0"
                  />
                  <span className="break-all">{move.to}</span>
                </li>
              ))
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}
